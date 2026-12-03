const Delivery = require("../models/Delivery");
const Rider = require("../models/Rider");
const respondError = require("../utils/respondError");
const publishDeliveryEvent = require("../rabbitmq/publisher");
const {
  assignPendingDeliveries
} = require("../services/deliveryWorkflow");

const getDeliveries = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status !== undefined) {
      const statuses = [
        "PENDING",
        "ASSIGNED",
        "PICKED_UP",
        "DELIVERED",
        "CANCELLED"
      ];

      if (!statuses.includes(req.query.status)) {
        return res.status(400).json({
          message: "Invalid delivery status"
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.riderId !== undefined) {
      filter.riderId = req.query.riderId;
    }

    const deliveries = await Delivery.find(filter)
      .populate("riderId", "fullName phone vehicleType vehicleNumber")
      .sort({
        createdAt: -1
      });

    return res.json({
      deliveries
    });
  } catch (error) {
    return respondError(res, error, "Delivery listing failed");
  }
};

const getDeliveryByOrderId = async (req, res) => {
  try {
    const delivery = await Delivery.findOne({
      orderId: req.params.orderId
    }).populate(
      "riderId",
      "fullName phone vehicleType vehicleNumber"
    );

    if (!delivery) {
      return res.status(404).json({
        message: "Delivery not found"
      });
    }

    return res.json({
      delivery
    });
  } catch (error) {
    return respondError(res, error, "Delivery lookup failed");
  }
};

const assignDelivery = async (req, res) => {
  let rider;
  let deliveryAssigned = false;

  try {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const { riderId } = body;

    if (!riderId) {
      return res.status(400).json({
        message: "riderId is required"
      });
    }

    const delivery = await Delivery.findOne({
      orderId: req.params.orderId
    });

    if (!delivery) {
      return res.status(404).json({
        message: "Delivery not found"
      });
    }

    if (delivery.status !== "PENDING") {
      return res.status(409).json({
        message: "Only pending deliveries can be assigned"
      });
    }

    rider = await Rider.findOneAndUpdate(
      {
        _id: riderId,
        isAvailable: true
      },
      {
        $set: {
          isAvailable: false
        }
      },
      {
        new: true
      }
    );

    if (!rider) {
      return res.status(409).json({
        message: "Rider was not found or is unavailable"
      });
    }

    const assignedDelivery = await Delivery.findOneAndUpdate(
      {
        _id: delivery._id,
        status: "PENDING",
        riderId: null
      },
      {
        $set: {
          riderId: rider._id,
          status: "ASSIGNED"
        }
      },
      {
        new: true
      }
    );

    if (!assignedDelivery) {
      await Rider.updateOne(
        {
          _id: rider._id
        },
        {
          $set: {
            isAvailable: true
          }
        }
      );

      return res.status(409).json({
        message: "Delivery was assigned by another request"
      });
    }

    deliveryAssigned = true;
    publishDeliveryEvent(assignedDelivery);

    return res.json({
      message: "Delivery assigned",
      delivery: assignedDelivery
    });
  } catch (error) {
    if (rider && !deliveryAssigned) {
      await Rider.updateOne(
        {
          _id: rider._id
        },
        {
          $set: {
            isAvailable: true
          }
        }
      );
    }

    return respondError(res, error, "Delivery assignment failed");
  }
};

const updateDeliveryStatus = async (req, res) => {
  try {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? req.body
        : {};
    const transitions = {
      PICKED_UP: "ASSIGNED",
      DELIVERED: "PICKED_UP"
    };
    const expectedStatus = transitions[body.status];

    if (!expectedStatus) {
      return res.status(400).json({
        message: "status must be PICKED_UP or DELIVERED"
      });
    }

    const delivery = await Delivery.findOneAndUpdate(
      {
        orderId: req.params.orderId,
        status: expectedStatus
      },
      {
        $set: {
          status: body.status
        }
      },
      {
        new: true
      }
    );

    if (!delivery) {
      const existingDelivery = await Delivery.findOne({
        orderId: req.params.orderId
      });

      if (!existingDelivery) {
        return res.status(404).json({
          message: "Delivery not found"
        });
      }

      return res.status(409).json({
        message: `Delivery must be ${expectedStatus} before it can become ${body.status}`
      });
    }

    if (delivery.status === "DELIVERED") {
      await Rider.updateOne(
        {
          _id: delivery.riderId
        },
        {
          $set: {
            isAvailable: true
          }
        }
      );
    }

    publishDeliveryEvent(delivery);

    if (delivery.status === "DELIVERED") {
      await assignPendingDeliveries();
    }

    return res.json({
      message: "Delivery status updated",
      delivery
    });
  } catch (error) {
    return respondError(res, error, "Delivery status update failed");
  }
};

module.exports = {
  getDeliveries,
  getDeliveryByOrderId,
  assignDelivery,
  updateDeliveryStatus
};
