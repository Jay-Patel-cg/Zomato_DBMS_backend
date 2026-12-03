const Delivery = require("../models/Delivery");
const Rider = require("../models/Rider");
const respondError = require("../utils/respondError");
const {
  assignPendingDeliveries
} = require("../services/deliveryWorkflow");

const createRider = async (req, res) => {
  try {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const {
      fullName,
      email,
      phone,
      vehicleType,
      vehicleNumber
    } = body;

    if (
      !fullName ||
      !email ||
      !phone ||
      !vehicleType ||
      !vehicleNumber
    ) {
      return res.status(400).json({
        message:
          "fullName, email, phone, vehicleType and vehicleNumber are required"
      });
    }

    const rider = await Rider.create({
      fullName,
      email,
      phone,
      vehicleType,
      vehicleNumber
    });

    await assignPendingDeliveries();

    const currentRider = await Rider.findById(rider._id);

    return res.status(201).json({
      message: "Rider created",
      rider: currentRider
    });
  } catch (error) {
    return respondError(res, error, "Rider creation failed");
  }
};

const getRiders = async (req, res) => {
  try {
    const filter = {};

    if (req.query.available !== undefined) {
      if (!["true", "false"].includes(req.query.available)) {
        return res.status(400).json({
          message: "available must be true or false"
        });
      }

      filter.isAvailable = req.query.available === "true";
    }

    const riders = await Rider.find(filter).sort({
      createdAt: -1
    });

    return res.json({
      riders
    });
  } catch (error) {
    return respondError(res, error, "Rider listing failed");
  }
};

const getRiderById = async (req, res) => {
  try {
    const rider = await Rider.findById(req.params.id);

    if (!rider) {
      return res.status(404).json({
        message: "Rider not found"
      });
    }

    return res.json({
      rider
    });
  } catch (error) {
    return respondError(res, error, "Rider lookup failed");
  }
};

const updateRider = async (req, res) => {
  try {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const allowedFields = [
      "fullName",
      "email",
      "phone",
      "vehicleType",
      "vehicleNumber"
    ];
    const updates = Object.fromEntries(
      Object.entries(body).filter(([key]) =>
        allowedFields.includes(key)
      )
    );

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "Provide at least one rider profile field to update"
      });
    }

    const rider = await Rider.findByIdAndUpdate(
      req.params.id,
      {
        $set: updates
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!rider) {
      return res.status(404).json({
        message: "Rider not found"
      });
    }

    return res.json({
      message: "Rider updated",
      rider
    });
  } catch (error) {
    return respondError(res, error, "Rider update failed");
  }
};

const updateAvailability = async (req, res) => {
  try {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const { isAvailable } = body;

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({
        message: "isAvailable must be a boolean"
      });
    }

    const rider = await Rider.findById(req.params.id);

    if (!rider) {
      return res.status(404).json({
        message: "Rider not found"
      });
    }

    const activeDelivery = await Delivery.exists({
      riderId: rider._id,
      status: {
        $in: ["ASSIGNED", "PICKED_UP"]
      }
    });

    if (isAvailable && activeDelivery) {
      return res.status(409).json({
        message: "Rider availability cannot change during an active delivery"
      });
    }

    rider.isAvailable = isAvailable;
    await rider.save();

    if (isAvailable) {
      await assignPendingDeliveries();
    }

    const currentRider = await Rider.findById(rider._id);

    return res.json({
      message: "Rider availability updated",
      rider: currentRider
    });
  } catch (error) {
    return respondError(res, error, "Rider availability update failed");
  }
};

const deleteRider = async (req, res) => {
  try {
    const rider = await Rider.findById(req.params.id);

    if (!rider) {
      return res.status(404).json({
        message: "Rider not found"
      });
    }

    const activeDelivery = await Delivery.exists({
      riderId: rider._id,
      status: {
        $in: ["ASSIGNED", "PICKED_UP"]
      }
    });

    if (activeDelivery) {
      return res.status(409).json({
        message: "Rider cannot be deleted during an active delivery"
      });
    }

    await Rider.deleteOne({
      _id: rider._id
    });

    return res.status(204).end();
  } catch (error) {
    return respondError(res, error, "Rider deletion failed");
  }
};

module.exports = {
  createRider,
  getRiders,
  getRiderById,
  updateRider,
  updateAvailability,
  deleteRider
};
