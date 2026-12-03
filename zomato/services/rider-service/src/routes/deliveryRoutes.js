const express = require("express");
const {
  getDeliveries,
  getDeliveryByOrderId,
  assignDelivery,
  updateDeliveryStatus
} = require("../controllers/deliveryController");

const router = express.Router();

router.get("/", getDeliveries);
router.get("/:orderId", getDeliveryByOrderId);
router.post("/:orderId/assign", assignDelivery);
router.patch("/:orderId/status", updateDeliveryStatus);

module.exports = router;
