const {
  getChannel,
  DELIVERY_QUEUE
} = require("./connection");

const publishDeliveryEvent = (delivery) => {
  const channel = getChannel();

  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  const event = {
    type: "delivery.updated",
    orderId: delivery.orderId,
    deliveryStatus: delivery.status,
    riderId: delivery.riderId
      ? delivery.riderId.toString()
      : null
  };

  channel.sendToQueue(
    DELIVERY_QUEUE,
    Buffer.from(JSON.stringify(event)),
    {
      persistent: true
    }
  );
};

module.exports = publishDeliveryEvent;
