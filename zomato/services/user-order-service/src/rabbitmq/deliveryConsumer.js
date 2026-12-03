const {
  getChannel,
  DELIVERY_QUEUE
} = require("./connection");
const {
  pool
} = require("../config/db");

const DELIVERY_STATUSES = new Set([
  "PENDING",
  "ASSIGNED",
  "PICKED_UP",
  "DELIVERED",
  "CANCELLED"
]);

const startDeliveryConsumer = async () => {
  const channel = getChannel();

  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  await channel.prefetch(1);

  await channel.consume(
    DELIVERY_QUEUE,
    async (message) => {
      if (!message) {
        return;
      }

      let event;

      try {
        event = JSON.parse(message.content.toString());
      } catch (error) {
        console.error("Invalid delivery event JSON:", error.message);
        channel.nack(message, false, false);
        return;
      }

      if (!event || typeof event !== "object") {
        console.error("Invalid delivery event payload");
        channel.nack(message, false, false);
        return;
      }

      const orderId = Number(event.orderId);
      const deliveryStatus = event.deliveryStatus;

      if (
        event.type !== "delivery.updated" ||
        !Number.isSafeInteger(orderId) ||
        orderId < 1 ||
        !DELIVERY_STATUSES.has(deliveryStatus) ||
        (event.riderId !== null &&
          (typeof event.riderId !== "string" ||
            event.riderId.trim() === ""))
      ) {
        console.error("Invalid delivery event:", event);
        channel.nack(message, false, false);
        return;
      }

      try {
        await pool.query(
          `
          UPDATE orders
          SET
            delivery_status = $1,
            rider_id = $2
          WHERE
            id = $3
            AND ($1 = 'CANCELLED' OR status <> 'CANCELLED')
          `,
          [
            deliveryStatus,
            event.riderId,
            orderId
          ]
        );

        channel.ack(message);
      } catch (error) {
        console.error("Delivery event processing failed:", error.message);
        channel.nack(message, false, true);
      }
    },
    {
      noAck: false
    }
  );

  console.log("User Order Service listening for delivery events");
};

module.exports = startDeliveryConsumer;
