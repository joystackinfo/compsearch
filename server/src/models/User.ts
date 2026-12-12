import { Schema, model, Types } from "mongoose";

export interface IUser {
  email: string;
  passwordHash: string;
  role: "student" | "admin";
  grade?: number;
  birthYear?: number;
  birthMonth?: number;
  state?: string;
    saved?: Types.ObjectId[];
  applied?: Types.ObjectId[];
  hidden?: Types.ObjectId[];
}

const userSchema = new Schema<IUser>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["student", "admin"], default: "student" },
  grade: Number,
  birthYear: Number,
  birthMonth: Number,
  state: String,
  saved: { type: [Schema.Types.ObjectId], default: [] },
  applied: { type: [Schema.Types.ObjectId], default: [] },
  hidden: { type: [Schema.Types.ObjectId], default: [] },
});

export const User = model<IUser>("User", userSchema);