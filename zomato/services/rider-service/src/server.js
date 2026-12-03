require("dotenv").config();

const express = require("express");
const cors = require("cors");
const {
  connectDB,
  closeDB
} = require("./config/db");
const {
  connectRabbitMQ,
  closeRabbitMQ
} = require("./rabbitmq/connection");
const startConsumer = require("./rabbitmq/consumer");
const riderRoutes = require("./routes/riderRoutes");
const deliveryRoutes = require("./routes/deliveryRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    service: "rider-service",
    status: "OK"
  });
});

app.use("/api/riders", riderRoutes);
app.use("/api/deliveries", deliveryRoutes);

const startServer = async () => {
  await connectDB();
  await connectRabbitMQ();
  await startConsumer();

  const port = Number(process.env.PORT || 5003);

  return app.listen(port, () => {
    console.log(`Rider Service running on port ${port}`);
  });
};

if (require.main === module) {
  let httpServer;

  const shutdown = async () => {
    try {
      if (httpServer && httpServer.listening) {
        await new Promise((resolve, reject) => {
          httpServer.close((error) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });
      }

      await Promise.all([
        closeRabbitMQ(),
        closeDB()
      ]);
    } catch (error) {
      console.error("Rider Service shutdown failed:", error.message);
      process.exitCode = 1;
    }
  };

  startServer()
    .then((server) => {
      httpServer = server;
    })
    .catch(async (error) => {
      console.error("Failed to start Rider Service:", error.message);
      await shutdown();
      process.exitCode = 1;
    });

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown); 
}

module.exports = {
  app,
  startServer
};
