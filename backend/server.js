const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const Razorpay = require("razorpay");
const crypto = require("crypto");
const fs = require("fs");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const plans = [
  {
    id: 1,
    name: "Monthly Gym Pass",
    duration: "30 days",
    price: 49900, // ₹499 in paise
  },
  {
    id: 2,
    name: "Quarterly Gym Pass",
    duration: "90 days",
    price: 129900, // ₹1299 in paise
  },
  {
    id: 3,
    name: "Yearly Gym Pass",
    duration: "365 days",
    price: 499900, // ₹4999 in paise
  },
];

function readMemberships() {
  return JSON.parse(fs.readFileSync("memberships.json", "utf-8"));
}

function saveMemberships(memberships) {
  fs.writeFileSync("memberships.json", JSON.stringify(memberships, null, 2));
}

app.get("/", (req, res) => {
  res.json({ message: "Gym Membership Razorpay Backend Running" });
});

app.get("/plans", (req, res) => {
  res.json(plans);
});

app.post("/create-order", async (req, res) => {
  try {
    const { planId } = req.body;

    const plan = plans.find((item) => item.id === Number(planId));

    if (!plan) {
      return res.status(404).json({ message: "Plan not found" });
    }

    const order = await razorpay.orders.create({
      amount: plan.price,
      currency: "INR",
      receipt: `gym_receipt_${Date.now()}`,
      notes: {
        planName: plan.name,
      },
    });

    res.json({
      key: process.env.RAZORPAY_KEY_ID,
      order,
      plan,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Order creation failed" });
  }
});

app.post("/verify-payment", (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      plan,
      memberName,
      memberEmail,
      memberPhone,
    } = req.body;

    const body = razorpay_order_id + "|" + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: "Invalid payment signature" });
    }

    const memberships = readMemberships();

    const newMembership = {
      id: Date.now(),
      memberName,
      memberEmail,
      memberPhone,
      plan,
      razorpay_order_id,
      razorpay_payment_id,
      status: "active",
      purchasedAt: new Date().toISOString(),
    };

    memberships.push(newMembership);
    saveMemberships(memberships);

    res.json({
      message: "Payment verified and membership activated",
      membership: newMembership,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Payment verification failed" });
  }
});

app.get("/memberships", (req, res) => {
  const memberships = readMemberships();
  res.json(memberships);
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});