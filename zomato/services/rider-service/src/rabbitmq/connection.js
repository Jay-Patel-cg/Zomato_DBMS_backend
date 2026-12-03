const amqp = require("amqplib");

let connection;
let channel;

const ORDER_QUEUE = "rider_order_events";
const DELIVERY_QUEUE = "delivery_events";

const connectRabbitMQ = async () => {
  if (!process.env.RABBITMQ_URL) {
    throw new Error("RABBITMQ_URL is required");
  }

  connection = await amqp.connect(process.env.RABBITMQ_URL);
  channel = await connection.createChannel();

  await channel.assertQueue(ORDER_QUEUE, {
    durable: true
  });
  await channel.assertQueue(DELIVERY_QUEUE, {
    durable: true
  });

  console.log("Rider Service connected to RabbitMQ");
};

const getChannel = () => channel;

const closeRabbitMQ = async () => {
  if (channel) {
    await channel.close();
    channel = undefined;
  }

  if (connection) {
    await connection.close();
    connection = undefined;
  }
};

module.exports = {
  connectRabbitMQ,
  getChannel,
  closeRabbitMQ,
  ORDER_QUEUE,
  DELIVERY_QUEUE
};
