const Delivery = require("../models/Delivery");
const Rider = require("../models/Rider");
const publishDeliveryEvent = require("../rabbitmq/publisher");

const assignDeliveryToAvailableRider = async (delivery) => {
  if (!delivery || delivery.status !== "PENDING") {
    return null;
  }

  const rider = await Rider.findOneAndUpdate(
    {
      isAvailable: true
    },
    {
      $set: {
        isAvailable: false
      }
    },
    {
      new: true,
      sort: {
        createdAt: 1
      }
    }
  );

  if (!rider) {
    return null;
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
    return null;
  }

  publishDeliveryEvent(assignedDelivery);
  return assignedDelivery;
};

const assignPendingDeliveries = async () => {
  while (true) {
    const delivery = await Delivery.findOne({
      status: "PENDING"
    }).sort({
      createdAt: 1
    });

    if (!delivery) {
      return;
    }

    const assignedDelivery =
      await assignDeliveryToAvailableRider(delivery);

    if (!assignedDelivery) {
      return;
    }
  }
};

const handleOrderEvent = async (event) => {
  const orderId = String(event.orderId);

  if (event.type === "order.created") {
    const delivery = await Delivery.findOneAndUpdate(
      {
        orderId
      },
      {
        $setOnInsert: {
          orderId,
          userId: Number(event.userId),
          restaurantId: String(event.restaurantId),
          deliveryAddress: String(event.deliveryAddress),
          status: "PENDING",
          riderId: null
        }
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true
      }
    );

    if (delivery.status === "PENDING") {
      await assignDeliveryToAvailableRider(delivery);
    } else {
      publishDeliveryEvent(delivery);
    }

    return;
  }

  if (event.type === "order.cancelled") {
    const delivery = await Delivery.findOne({
      orderId
    });

    if (!delivery || delivery.status === "DELIVERED") {
      return;
    }

    if (delivery.status !== "CANCELLED") {
      const cancelledDelivery =
        await Delivery.findOneAndUpdate(
          {
            _id: delivery._id,
            status: {
              $nin: ["DELIVERED", "CANCELLED"]
            }
          },
          {
            $set: {
              status: "CANCELLED"
            }
          },
          {
            new: true
          }
        );

      if (!cancelledDelivery) {
        return;
      }

      if (cancelledDelivery.riderId) {
        await Rider.updateOne(
          {
            _id: cancelledDelivery.riderId
          },
          {
            $set: {
              isAvailable: true
            }
          }
        );
      }

      publishDeliveryEvent(cancelledDelivery);
      await assignPendingDeliveries();
      return;
    }

    publishDeliveryEvent(delivery);
  }
};

module.exports = {
  assignDeliveryToAvailableRider,
  assignPendingDeliveries,
  handleOrderEvent
};
