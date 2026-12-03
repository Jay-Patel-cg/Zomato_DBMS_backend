const mongoose = require("mongoose");

const riderSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      maxlength: 254
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      maxlength: 30
    },
    vehicleType: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      enum: ["BICYCLE", "MOTORCYCLE", "CAR"]
    },
    vehicleNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: 30
    },
    isAvailable: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Rider", riderSchema);
