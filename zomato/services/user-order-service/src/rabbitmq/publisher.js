const {
  getChannel,
  QUEUE,
  RIDER_ORDER_QUEUE
} = require("./connection");

const publishOrderEvent = (event) => {
  const channel = getChannel();

  if (!channel) {
    throw new Error(
      "RabbitMQ channel is not ready"
    );
  }

  const message = Buffer.from(
    JSON.stringify(event)
  );

  for (const queue of [QUEUE, RIDER_ORDER_QUEUE]) {
    channel.sendToQueue(
      queue,
      message,
      {
        persistent: true
      }
    );
  }

  console.log(
    "RabbitMQ event published:",
    event.type
  );
};

module.exports =
  publishOrderEvent;