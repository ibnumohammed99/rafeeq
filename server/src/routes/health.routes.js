const express = require("express");

const router = express.Router();

router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Rafeeq API is running successfully.",
    data: {
      status: "healthy",
      service: "Rafeeq API",
    },
  });
});

module.exports = router;
