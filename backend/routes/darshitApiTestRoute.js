const express = require("express");
const { darshitApiTest } = require("../controllers/darshitApiTestController");

const router = express.Router();

router.route("/").get(darshitApiTest);

module.exports = router;
