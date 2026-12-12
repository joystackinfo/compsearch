import { Schema, model, Types } from "mongoose";

export interface IReport {
  competition: Types.ObjectId;
  text: string;
  resolved: boolean;
  createdAt: Date;
}

const reportSchema = new Schema<IReport>({
  competition: { type: Schema.Types.ObjectId, ref: "Competition", required: true },
  text: { type: String, required: true, maxlength: 500 },
  resolved: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

export const Report = model<IReport>("Report", reportSchema);