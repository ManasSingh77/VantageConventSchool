import Student from '../models/Student.js';
import FeeRule from '../models/FeeRule.js';
import Payment from '../models/Payment.js';
import Concession from '../models/Concession.js';
import { writeAudit } from '../utils/audit.js';

const quarters = [
  { quarter: 1, label: 'Quarter 1', period: 'Apr – Jun' },
  { quarter: 2, label: 'Quarter 2', period: 'Jul – Sep' },
  { quarter: 3, label: 'Quarter 3', period: 'Oct – Dec' },
  { quarter: 4, label: 'Quarter 4', period: 'Jan – Mar' }
];

function currentAcademicYear(now = new Date()) {
  const start = now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
  return `${start}-${String(start + 1).slice(-2)}`;
}

function currentQuarter(now = new Date()) {
  const month = now.getMonth() + 1;
  if (month >= 4 && month <= 6) return 1;
  if (month >= 7 && month <= 9) return 2;
  if (month >= 10) return 3;
  return 4;
}

function normalizeStudentPayload(body) {
  const payload = { ...body };
  if (payload.serialNumber === '') delete payload.serialNumber;
  else if (payload.serialNumber !== undefined) payload.serialNumber = Number(payload.serialNumber);
  for (const field of ['dateOfBirth', 'dateOfAdmission', 'dateOfRemoval']) {
    if (payload[field] === '') payload[field] = null;
  }
  return payload;
}

function feeAmount(rule, feeType, quarter) {
  const key = `q${quarter}`;
  const quarterly = feeType === 'academic' ? Number(rule?.academicQuarterlyFee || 0) : Number(rule?.transportQuarterlyFee || 0);
  const perQuarter = feeType === 'academic' ? Number(rule?.academicFees?.[key] || 0) : Number(rule?.transportFees?.[key] || 0);
  return perQuarter || quarterly;
}

export async function buildLedger(student, academicYear, excludedPaymentId, feeType) {
  const rule = await FeeRule.findOne({ className: student.className, academicYear });
  const query = { student: student._id, 'allocations.academicYear': academicYear };
  if (excludedPaymentId) query._id = { $ne: excludedPaymentId };
  let payments = await Payment.find(query)
    .populate('receivedBy', 'name username')
    .populate('lastEditedBy', 'name username')
    .sort({ createdAt: -1 });
  if (feeType) payments = payments.filter(payment => payment.allocations.some(allocation => allocation.feeType === feeType && allocation.academicYear === academicYear));
  const paidByQuarter = Object.fromEntries(quarters.map(q => [q.quarter, { academic: 0, transport: 0 }]));
  const concessionByQuarter = Object.fromEntries(quarters.map(q => [q.quarter, { academic: 0, transport: 0 }]));
  for (const payment of payments) {
    for (const allocation of payment.allocations) {
      if (allocation.academicYear === academicYear && paidByQuarter[allocation.quarter]) {
        paidByQuarter[allocation.quarter][allocation.feeType] += allocation.amount;
      }
    }
  }
  let concessions = await Concession.find({ student: student._id, academicYear }).populate('grantedBy', 'name username').sort({ createdAt: -1 });
  if (feeType) concessions = concessions.filter(concession => concession.feeType === feeType);
  for (const concession of concessions) {
    if (concessionByQuarter[concession.quarter]) concessionByQuarter[concession.quarter][concession.feeType] += concession.amount;
  }
  const activeQuarter = academicYear === currentAcademicYear() ? currentQuarter() : 4;
  const ledger = quarters.map(q => {
    const academicGrossDue = feeAmount(rule, 'academic', q.quarter);
    const transportGrossDue = student.transportEnabled ? feeAmount(rule, 'transport', q.quarter) : 0;
    const academicConcession = Math.min(academicGrossDue, concessionByQuarter[q.quarter].academic);
    const transportConcession = Math.min(transportGrossDue, concessionByQuarter[q.quarter].transport);
    const academicDue = Math.max(0, academicGrossDue - academicConcession);
    const transportDue = Math.max(0, transportGrossDue - transportConcession);
    const academicPaid = paidByQuarter[q.quarter].academic;
    const transportPaid = paidByQuarter[q.quarter].transport;
    const totalDue = academicDue + transportDue;
    const totalPaid = academicPaid + transportPaid;
    const academicRemaining = Math.max(0, academicDue - academicPaid);
    const transportRemaining = Math.max(0, transportDue - transportPaid);
    const totalConcession = academicConcession + transportConcession;
    const due = feeType === 'academic' ? academicDue : feeType === 'transport' ? transportDue : totalDue;
    const paid = feeType === 'academic' ? academicPaid : feeType === 'transport' ? transportPaid : totalPaid;
    const concession = feeType === 'academic' ? academicConcession : feeType === 'transport' ? transportConcession : totalConcession;
    const grossDue = feeType === 'academic' ? academicGrossDue : feeType === 'transport' ? transportGrossDue : academicGrossDue + transportGrossDue;
    const remaining = feeType === 'academic' ? academicRemaining : feeType === 'transport' ? transportRemaining : Math.max(0, totalDue - totalPaid);
    return { ...q, academicGrossDue, transportGrossDue, academicConcession, transportConcession, academicDue, transportDue, academicPaid, transportPaid, academicRemaining, transportRemaining, paid, concession, remaining, grossDue, due, isDue: q.quarter <= activeQuarter };
  });
  return { rule, payments, concessions, ledger, activeQuarter, feeType: feeType || null, dueNow: ledger.filter(q => q.isDue).reduce((sum, q) => sum + q.remaining, 0) };
}

function allocateOldest(amount, ledger, academicYear, feeType) {
  let remainingAmount = amount;
  const allocations = [];
  for (const q of ledger.filter(item => item.isDue)) {
    if (remainingAmount <= 0) break;
    const remainingForQuarter = feeType === 'transport' ? q.transportRemaining : q.academicRemaining;
    const allocatedAmount = Math.min(remainingAmount, remainingForQuarter);
    if (allocatedAmount > 0) allocations.push({ feeType, quarter: q.quarter, academicYear, amount: allocatedAmount });
    remainingAmount -= allocatedAmount;
  }
  if (remainingAmount > 0) throw Object.assign(new Error(`Amount exceeds the ${feeType} fees due through the current quarter`), { status: 400 });
  return allocations;
}

export async function listStudents(req, res) {
  const q = req.query.q?.trim();
  const escaped = q?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = q ? { $or: [
    { name: new RegExp(escaped, 'i') }, { admissionNumber: new RegExp(escaped, 'i') },
    { fatherName: new RegExp(escaped, 'i') }, { motherName: new RegExp(escaped, 'i') },
    { mobileNumber: new RegExp(escaped, 'i') }, { alternateMobileNumber: new RegExp(escaped, 'i') },
    { penNumber: new RegExp(escaped, 'i') }, { aadharNumber: new RegExp(escaped, 'i') },
    { className: new RegExp(`^${escaped}$`, 'i') }
  ] } : {};
  res.json(await Student.find(filter).sort({ name: 1 }).limit(200));
}

export async function getStudent(req, res) {
  const student = await Student.findById(req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found' });
  const academicYear = req.query.year || currentAcademicYear();
  const feeType = ['academic', 'transport'].includes(req.query.feeType) ? req.query.feeType : null;
  const fee = await buildLedger(student, academicYear, null, feeType);
  res.json({ student, academicYear, ...fee });
}

export async function createStudent(req, res) {
  const student = await Student.create({ ...normalizeStudentPayload(req.body), createdBy: req.user._id });
  await writeAudit(req.user._id, 'STUDENT_CREATED', 'Student', student._id, { studentId: student._id, studentName: student.name, admissionNumber: student.admissionNumber, className: student.className });
  res.status(201).json(student);
}

export async function updateStudent(req, res) {
  const before = await Student.findById(req.params.id).lean();
  const student = await Student.findByIdAndUpdate(req.params.id, { ...normalizeStudentPayload(req.body), updatedBy: req.user._id }, { new: true, runValidators: true });
  if (!student) return res.status(404).json({ message: 'Student not found' });
  await writeAudit(req.user._id, 'STUDENT_UPDATED', 'Student', student._id, { studentId: student._id, studentName: student.name, admissionNumber: student.admissionNumber, before, after: student.toObject() });
  res.json(student);
}

export async function feeSummary(req, res) {
  const student = await Student.findById(req.params.id);
  if (!student) return res.status(404).json({ message: 'Student not found' });
  const academicYear = req.query.year || currentAcademicYear();
  const feeType = ['academic', 'transport'].includes(req.query.feeType) ? req.query.feeType : null;
  res.json({ student, academicYear, ...(await buildLedger(student, academicYear, null, feeType)) });
}

export async function recordPayment(req, res) {
  const { studentId, receiptNumber, amount, paymentMode, transactionReference, note } = req.body;
  const feeType = ['academic', 'transport'].includes(req.body.feeType) ? req.body.feeType : 'academic';
  const numericAmount = Number(amount);
  const student = await Student.findById(studentId);
  if (!student || !receiptNumber || numericAmount <= 0) return res.status(400).json({ message: 'Student, receipt number, and a positive amount are required' });
  if (feeType === 'transport' && !student.transportEnabled) return res.status(400).json({ message: 'This student is not enrolled for school transport' });
  const academicYear = req.body.academicYear || currentAcademicYear();
  const summary = await buildLedger(student, academicYear, null, feeType);
  if (!summary.rule) return res.status(400).json({ message: `Configure fee rules for class ${student.className} before collecting payment` });
  const allocations = allocateOldest(numericAmount, summary.ledger, academicYear, feeType);
  const payment = await Payment.create({ student, receiptNumber, amount: numericAmount, allocations, paymentMode, transactionReference, note, receivedBy: req.user._id });
  await writeAudit(req.user._id, 'PAYMENT_RECORDED', 'Payment', payment._id, {
    paymentId: payment._id, studentId: student._id, studentName: student.name, admissionNumber: student.admissionNumber,
    receiptNumber: payment.receiptNumber, amount: numericAmount, feeType, paymentMode, transactionReference, allocations
  });
  res.status(201).json(await payment.populate('receivedBy', 'name username'));
}

export async function updatePayment(req, res) {
  const payment = await Payment.findById(req.params.id).populate('student');
  if (!payment) return res.status(404).json({ message: 'Payment not found' });
  const before = payment.toObject();
  const amount = Number(req.body.amount ?? payment.amount);
  if (amount <= 0) return res.status(400).json({ message: 'Amount must be positive' });
  const academicYear = payment.allocations[0]?.academicYear || currentAcademicYear();
  const feeType = ['academic', 'transport'].includes(req.body.feeType) ? req.body.feeType : payment.allocations[0]?.feeType || 'academic';
  if (feeType === 'transport' && !payment.student.transportEnabled) return res.status(400).json({ message: 'This student is not enrolled for school transport' });
  const summary = await buildLedger(payment.student, academicYear, payment._id, feeType);
  payment.amount = amount;
  payment.allocations = allocateOldest(amount, summary.ledger, academicYear, feeType);
  for (const field of ['receiptNumber', 'paymentMode', 'transactionReference', 'note']) if (req.body[field] !== undefined) payment[field] = req.body[field];
  payment.lastEditedBy = req.user._id; payment.lastEditedAt = new Date();
  await payment.save();
  await writeAudit(req.user._id, 'PAYMENT_UPDATED', 'Payment', payment._id, {
    paymentId: payment._id, studentId: payment.student._id, studentName: payment.student.name,
    admissionNumber: payment.student.admissionNumber, receiptNumber: payment.receiptNumber,
    previousAmount: before.amount, amount: payment.amount, before, after: payment.toObject()
  });
  res.json(await payment.populate([{ path: 'receivedBy', select: 'name username' }, { path: 'lastEditedBy', select: 'name username' }]));
}
