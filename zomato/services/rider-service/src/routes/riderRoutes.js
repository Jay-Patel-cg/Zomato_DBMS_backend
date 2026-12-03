const express = require("express");
const {
  createRider,
  getRiders,
  getRiderById,
  updateRider,
  updateAvailability,
  deleteRider
} = require("../controllers/riderController");

const router = express.Router();

router.post("/", createRider);
router.get("/", getRiders);
router.get("/:id", getRiderById);
router.patch("/:id", updateRider);
router.patch("/:id/availability", updateAvailability);
router.delete("/:id", deleteRider);

module.exports = router;
