const amqp = require("amqplib");

let channel;

const QUEUE = "order_events";
const RIDER_ORDER_QUEUE = "rider_order_events";
const DELIVERY_QUEUE = "delivery_events";

const connectRabbitMQ = async () => {
  try {
    const connection =
      await amqp.connect(
        process.env.RABBITMQ_URL
      );

    channel =
      await connection.createChannel();

    await channel.assertQueue(
      QUEUE,
      {
        durable: true
      }
    );

    await channel.assertQueue(
      RIDER_ORDER_QUEUE,
      {
        durable: true
      }
    );

    await channel.assertQueue(
      DELIVERY_QUEUE,
      {
        durable: true
      }
    );

    console.log(
      "User Order Service connected to RabbitMQ"
    );
  } catch (error) {
    console.error(
      "RabbitMQ connection failed:",
      error.message
    );

    process.exit(1);
  }
};

const getChannel = () => {
  return channel;
};

module.exports = {
  connectRabbitMQ,
  getChannel,
  QUEUE,
  RIDER_ORDER_QUEUE,
  DELIVERY_QUEUE
};