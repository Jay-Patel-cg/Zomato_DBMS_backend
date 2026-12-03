const {
  getChannel,
  ORDER_QUEUE
} = require("./connection");
const {
  handleOrderEvent
} = require("../services/deliveryWorkflow");

const isValidOrderEvent = (event) => {
  if (
    !event ||
    !["order.created", "order.cancelled"].includes(event.type) ||
    (typeof event.orderId !== "number" &&
      typeof event.orderId !== "string") ||
    String(event.orderId).trim() === ""
  ) {
    return false;
  }

  if (
    !Number.isSafeInteger(Number(event.orderId)) ||
    Number(event.orderId) < 1
  ) {
    return false;
  }

  if (event.type === "order.cancelled") {
    return true;
  }

  return (
    Number.isSafeInteger(Number(event.userId)) &&
    Number(event.userId) > 0 &&
    typeof event.restaurantId === "string" &&
    event.restaurantId.trim() !== "" &&
    typeof event.deliveryAddress === "string" &&
    event.deliveryAddress.trim() !== ""
  );
};

const startConsumer = async () => {
  const channel = getChannel();

  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  await channel.prefetch(1);

  await channel.consume(
    ORDER_QUEUE,
    async (message) => {
      if (!message) {
        return;
      }

      let event;

      try {
        event = JSON.parse(message.content.toString());
      } catch (error) {
        console.error("Invalid order event JSON:", error.message);
        channel.nack(message, false, false);
        return;
      }

      if (!isValidOrderEvent(event)) {
        console.error("Invalid order event:", event);
        channel.nack(message, false, false);
        return;
      }

      try {
        await handleOrderEvent(event);
        channel.ack(message);
      } catch (error) {
        console.error("Order event processing failed:", error.message);
        channel.nack(message, false, true);
      }
    },
    {
      noAck: false
    }
  );

  console.log("Rider Service listening for order events");
};

module.exports = startConsumer;
