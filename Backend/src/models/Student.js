import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  admissionNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  serialNumber: { type: Number, unique: true, sparse: true },
  name: { type: String, required: true, trim: true },
  fatherName: { type: String, trim: true }, motherName: { type: String, trim: true },
  penNumber: { type: String, trim: true },
  className: { type: String, required: true }, section: { type: String, trim: true, uppercase: true },
  classOfAdmission: { type: String, trim: true },
  dateOfBirth: Date, dateOfAdmission: Date, dateOfRemoval: Date, address: String,
  aadharNumber: { type: String, trim: true },
  relatedDocuments: { type: String, trim: true },
  mobileNumber: { type: String, trim: true }, alternateMobileNumber: { type: String, trim: true },
  transportEnabled: { type: Boolean, default: true },
  busStop: { type: mongoose.Schema.Types.ObjectId, ref: 'BusStop' },
  previousAcademicBalance: { type: Number, min: 0, default: 0 },
  previousTransportBalance: { type: Number, min: 0, default: 0 },
  academicAnnualFee: { type: Number, min: 0, default: 0 },
  transportAnnualFee: { type: Number, min: 0, default: 0 },
  active: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export default mongoose.model('Student', studentSchema);
