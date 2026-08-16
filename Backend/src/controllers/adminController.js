import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import FeeRule from '../models/FeeRule.js';
import Student from '../models/Student.js';
import Concession from '../models/Concession.js';
import Payment from '../models/Payment.js';
import BusStop from '../models/BusStop.js';
import NotificationSettings from '../models/NotificationSettings.js';
import { writeAudit } from '../utils/audit.js';
import { buildLedger } from './studentController.js';
import { sendDailySummaryEmail } from '../services/backgroundJobs.js';

function currentAcademicYear(now = new Date()) {
  const start = now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
  return `${start}-${String(start + 1).slice(-2)}`;
}

export async function listEmployees(req, res) { res.json(await User.find({ role: 'employee' }).select('-passwordHash').sort({ createdAt: -1 })); }
export async function createEmployee(req, res) {
  const { username, password, name } = req.body;
  if (!username || !name || !password || password.length < 8) return res.status(400).json({ message: 'Name, username and an 8+ character password are required' });
  const user = await User.create({ username, name, passwordHash: await bcrypt.hash(password, 12), role: 'employee' });
  await writeAudit(req.user._id, 'EMPLOYEE_CREATED', 'User', user._id, { username: user.username });
  res.status(201).json({ id: user.id, username: user.username, name: user.name, active: user.active });
}
export async function toggleEmployee(req, res) {
  const user = await User.findOne({ _id: req.params.id, role: 'employee' });
  if (!user) return res.status(404).json({ message: 'Employee not found' });
  user.active = !user.active; await user.save();
  await writeAudit(req.user._id, 'EMPLOYEE_STATUS_CHANGED', 'User', user._id, { active: user.active });
  res.json({ id: user.id, active: user.active });
}

export async function listBusStops(_req, res) {
  res.json(await BusStop.find({ active: { $ne: false } }).sort({ name: 1 }));
}

export async function createBusStop(req, res) {
  const name = req.body.name?.trim();
  if (!name) return res.status(400).json({ message: 'Bus stop name is required' });
  const busStop = await BusStop.create({ name, createdBy: req.user._id });
  await writeAudit(req.user._id, 'BUS_STOP_CREATED', 'BusStop', busStop._id, { busStopId: busStop._id, name: busStop.name });
  res.status(201).json(busStop);
}

export async function updateBusStop(req, res) {
  const name = req.body.name?.trim();
  if (!name) return res.status(400).json({ message: 'Bus stop name is required' });
  const before = await BusStop.findById(req.params.id).lean();
  const busStop = await BusStop.findOneAndUpdate({ _id: req.params.id, active: { $ne: false } }, { name, updatedBy: req.user._id }, { new: true, runValidators: true });
  if (!busStop) return res.status(404).json({ message: 'Bus stop not found' });
  await writeAudit(req.user._id, 'BUS_STOP_UPDATED', 'BusStop', busStop._id, { busStopId: busStop._id, before, after: busStop.toObject() });
  res.json(busStop);
}

export async function deleteBusStop(req, res) {
  const inUse = await Student.exists({ busStop: req.params.id, active: { $ne: false } });
  if (inUse) return res.status(400).json({ message: 'This bus stop is assigned to students. Reassign them before deleting.' });
  const busStop = await BusStop.findOneAndUpdate({ _id: req.params.id, active: { $ne: false } }, { active: false, updatedBy: req.user._id }, { new: true });
  if (!busStop) return res.status(404).json({ message: 'Bus stop not found' });
  await writeAudit(req.user._id, 'BUS_STOP_DELETED', 'BusStop', busStop._id, { busStopId: busStop._id, name: busStop.name });
  res.json({ message: 'Bus stop deleted' });
}

export async function getNotificationSettings(_req, res) {
  const settings = await NotificationSettings.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: { key: 'default', dailyReportRecipients: [] } },
    { upsert: true, new: true }
  );
  res.json({ dailyReportRecipients: settings.dailyReportRecipients, lastDailySummarySentOn: settings.lastDailySummarySentOn || null });
}

export async function updateNotificationSettings(req, res) {
  const recipients = Array.isArray(req.body.dailyReportRecipients) ? req.body.dailyReportRecipients : [];
  const dailyReportRecipients = [...new Set(recipients.map(email => String(email || '').trim().toLowerCase()).filter(Boolean))];
  const invalid = dailyReportRecipients.find(email => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  if (invalid) return res.status(400).json({ message: `Invalid email address: ${invalid}` });
  const settings = await NotificationSettings.findOneAndUpdate(
    { key: 'default' },
    { dailyReportRecipients, updatedBy: req.user._id },
    { upsert: true, new: true, runValidators: true }
  );
  await writeAudit(req.user._id, 'NOTIFICATION_SETTINGS_UPDATED', 'NotificationSettings', settings._id, { dailyReportRecipients });
  res.json({ dailyReportRecipients: settings.dailyReportRecipients, lastDailySummarySentOn: settings.lastDailySummarySentOn || null });
}

export async function sendDailySummaryNow(_req, res) {
  res.json(await sendDailySummaryEmail(true));
}

export async function saveFeeRules(req, res) {
  const rules = req.body.rules;
  if (!Array.isArray(rules)) return res.status(400).json({ message: 'Rules must be an array' });
  await Promise.all(rules.map(rule => {
    const academicQuarterlyFee = Number(rule.academicQuarterlyFee || rule.academicFees?.q1 || 0);
    const transportQuarterlyFee = Number(rule.transportQuarterlyFee || rule.transportFees?.q1 || 0);
    const payload = {
      ...rule,
      academicQuarterlyFee,
      transportQuarterlyFee,
      academicFees: {
        q1: Number(rule.academicFees?.q1 ?? academicQuarterlyFee),
        q2: Number(rule.academicFees?.q2 ?? academicQuarterlyFee),
        q3: Number(rule.academicFees?.q3 ?? academicQuarterlyFee),
        q4: Number(rule.academicFees?.q4 ?? academicQuarterlyFee)
      },
      transportFees: {
        q1: Number(rule.transportFees?.q1 ?? transportQuarterlyFee),
        q2: Number(rule.transportFees?.q2 ?? transportQuarterlyFee),
        q3: Number(rule.transportFees?.q3 ?? transportQuarterlyFee),
        q4: Number(rule.transportFees?.q4 ?? transportQuarterlyFee)
      },
      updatedBy: req.user._id
    };
    return FeeRule.findOneAndUpdate(
      { className: payload.className, academicYear: payload.academicYear },
      payload, { upsert: true, new: true, runValidators: true }
    );
  }));
  await writeAudit(req.user._id, 'FEE_RULES_UPDATED', 'FeeRule', null, { count: rules.length });
  res.json({ message: 'Fee structure saved' });
}

export async function createConcession(req, res) {
  const { studentId, feeType, quarter, academicYear, note } = req.body;
  const amount = Number(req.body.amount);
  const numericQuarter = Number(quarter);
  if (!studentId || !['academic', 'transport'].includes(feeType) || !academicYear || numericQuarter < 1 || numericQuarter > 4 || amount <= 0) {
    return res.status(400).json({ message: 'Student, fee type, quarter, academic year and positive amount are required' });
  }
  const student = await Student.findById(studentId);
  if (!student) return res.status(404).json({ message: 'Student not found' });
  const summary = await buildLedger(student, academicYear);
  const quarterRow = summary.ledger.find(row => row.quarter === numericQuarter);
  const grossDue = feeType === 'academic' ? quarterRow.academicGrossDue : quarterRow.transportGrossDue;
  const existingConcession = feeType === 'academic' ? quarterRow.academicConcession : quarterRow.transportConcession;
  if (amount > Math.max(0, grossDue - existingConcession)) {
    return res.status(400).json({ message: `Concession cannot exceed the remaining ${feeType} fee for Quarter ${numericQuarter}` });
  }
  const concession = await Concession.create({ student: student._id, feeType, quarter: numericQuarter, academicYear, amount, note, grantedBy: req.user._id });
  await writeAudit(req.user._id, 'CONCESSION_GRANTED', 'Concession', concession._id, {
    concessionId: concession._id, studentId: student._id, studentName: student.name, admissionNumber: student.admissionNumber,
    className: student.className, section: student.section, feeType, quarter: numericQuarter, academicYear, amount, note
  });
  res.status(201).json(await concession.populate('grantedBy', 'name username'));
}

export async function feeReport(req, res) {
  const academicYear = req.query.year || currentAcademicYear();
  const feeType = ['academic', 'transport'].includes(req.query.feeType) ? req.query.feeType : null;
  const filter = {};
  if (req.query.className) filter.className = req.query.className;
  if (req.query.section) filter.section = req.query.section;
  if (req.query.search) {
    const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: new RegExp(escaped, 'i') }, { admissionNumber: new RegExp(escaped, 'i') }];
  }
  if (req.query.busStop) filter.busStop = req.query.busStop;
  filter.active = { $ne: false };
  const selectedQuarter = req.query.quarter !== undefined && req.query.quarter !== '' ? Number(req.query.quarter) : null;
  const students = await Student.find(filter).populate('busStop', 'name').sort({ className: 1, section: 1, name: 1 }).limit(500);
  const rows = await Promise.all(students.map(async student => {
    const summary = await buildLedger(student, academicYear, null, feeType);
    const reportLedger = selectedQuarter === null ? summary.ledger : summary.ledger.filter(quarter => quarter.quarter === selectedQuarter);
    const totals = reportLedger.reduce((acc, quarter) => ({
      grossDue: acc.grossDue + quarter.grossDue,
      concession: acc.concession + quarter.concession,
      netDue: acc.netDue + quarter.due,
      paid: acc.paid + quarter.paid,
      remaining: acc.remaining + quarter.remaining,
      dueNow: acc.dueNow + (quarter.isDue ? quarter.remaining : 0)
    }), { grossDue: 0, concession: 0, netDue: 0, paid: 0, remaining: 0, dueNow: 0 });
    return {
      student: {
        _id: student._id, name: student.name, admissionNumber: student.admissionNumber,
        className: student.className, section: student.section, fatherName: student.fatherName,
        mobileNumber: student.mobileNumber, transportEnabled: student.transportEnabled,
        busStop: student.busStop ? { _id: student.busStop._id, name: student.busStop.name } : null
      },
      hasFeeRule: true,
      activeQuarter: summary.activeQuarter,
      totals,
      quarters: reportLedger.map(q => ({
        quarter: q.quarter, grossDue: q.grossDue, concession: q.concession,
        netDue: q.due, paid: q.paid, remaining: q.remaining, isDue: q.isDue
      }))
    };
  }));
  const totals = rows.reduce((acc, row) => ({
    grossDue: acc.grossDue + row.totals.grossDue,
    concession: acc.concession + row.totals.concession,
    netDue: acc.netDue + row.totals.netDue,
    paid: acc.paid + row.totals.paid,
    remaining: acc.remaining + row.totals.remaining,
    dueNow: acc.dueNow + row.totals.dueNow
  }), { grossDue: 0, concession: 0, netDue: 0, paid: 0, remaining: 0, dueNow: 0 });
  res.json({ academicYear, feeType: feeType || 'all', count: rows.length, totals, rows });
}

export async function dashboardStats(req, res) {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = formatter.format(now);
  const start = new Date(`${today}T00:00:00+05:30`);
  const end = new Date(`${today}T23:59:59.999+05:30`);
  const [students, payments] = await Promise.all([
    Student.countDocuments({ active: true }),
    Payment.find({ createdAt: { $gte: start, $lte: end } }).lean()
  ]);
  const collection = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const academicCollection = payments.reduce((sum, payment) => sum + payment.allocations.filter(a => a.feeType === 'academic').reduce((inner, a) => inner + Number(a.amount || 0), 0), 0);
  const transportCollection = payments.reduce((sum, payment) => sum + payment.allocations.filter(a => a.feeType === 'transport').reduce((inner, a) => inner + Number(a.amount || 0), 0), 0);
  res.json({ date: today, students, paymentsToday: payments.length, collection, academicCollection, transportCollection });
}
export async function auditLogs(req, res) {
  const filter = {};
  if (req.query.action) filter.action = req.query.action;
  else filter.action = { $ne: 'LOGIN' };
  if (req.query.actor) filter.actor = req.query.actor;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00+05:30`);
    if (req.query.to) filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999+05:30`);
  }
  let logs = await AuditLog.find(filter).populate('actor', 'name username role').sort({ createdAt: -1 }).limit(500).lean();
  if (req.query.timeFrom || req.query.timeTo) {
    const start = req.query.timeFrom ? Number(req.query.timeFrom.split(':')[0]) * 60 + Number(req.query.timeFrom.split(':')[1]) : 0;
    const end = req.query.timeTo ? Number(req.query.timeTo.split(':')[0]) * 60 + Number(req.query.timeTo.split(':')[1]) : 1439;
    logs = logs.filter(log => {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(log.createdAt);
      const minute = Number(parts.find(p => p.type === 'hour').value) * 60 + Number(parts.find(p => p.type === 'minute').value);
      return minute >= start && minute <= end;
    });
  }
  if (req.query.search) {
    const needle = req.query.search.toLowerCase();
    logs = logs.filter(log => JSON.stringify(log).toLowerCase().includes(needle));
  }
  res.json(logs.slice(0, 200));
}
