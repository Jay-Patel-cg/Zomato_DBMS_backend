const mongoose = require("mongoose");
const Rider = require("../models/Rider");
const Delivery = require("../models/Delivery");

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required");
  }

  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([
    Rider.init(),
    Delivery.init()
  ]);
  console.log("Rider Service connected to MongoDB");
};

const closeDB = async () => {
  await mongoose.disconnect();
};

module.exports = {
  connectDB,
  closeDB
};
