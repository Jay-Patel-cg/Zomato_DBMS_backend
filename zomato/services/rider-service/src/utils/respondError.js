const respondError = (res, error, context) => {
  console.error(`${context}:`, error.message);

  if (error.code === 11000) {
    return res.status(409).json({
      message: "A rider with that email, phone or vehicle number already exists"
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError" ||
    error instanceof SyntaxError
  ) {
    return res.status(400).json({
      message: "Invalid request"
    });
  }

  return res.status(500).json({
    message: "Server error"
  });
};

module.exports = respondError;
