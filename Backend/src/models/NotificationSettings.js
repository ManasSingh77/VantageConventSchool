import mongoose from 'mongoose';

const notificationSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  dailyReportRecipients: { type: [String], default: [] },
  lastDailySummarySentOn: { type: String },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export default mongoose.model('NotificationSettings', notificationSettingsSchema);
import mongoose from 'mongoose';

const notificationSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  dailyReportRecipients: [{ type: String, trim: true, lowercase: true }],
  lastDailySummarySentOn: String,
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export default mongoose.model('NotificationSettings', notificationSettingsSchema);
