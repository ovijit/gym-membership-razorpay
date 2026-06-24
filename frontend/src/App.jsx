import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState("");
  const [member, setMember] = useState({
    name: "",
    email: "",
    phone: "",
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  async function fetchPlans() {
    const res = await fetch("http://localhost:5001/plans");
    const data = await res.json();
    setPlans(data);
  }

  function loadRazorpayScript() {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";

      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);

      document.body.appendChild(script);
    });
  }

  async function buyPlan(planId) {
    if (!member.name || !member.email || !member.phone) {
      alert("Please fill name, email, and phone");
      return;
    }

    setStatus("Loading Razorpay...");

    const scriptLoaded = await loadRazorpayScript();

    if (!scriptLoaded) {
      setStatus("Razorpay SDK failed to load");
      return;
    }

    setStatus("Creating order...");

    const orderRes = await fetch("http://localhost:5001/create-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ planId }),
    });

    const orderData = await orderRes.json();

    if (!orderRes.ok) {
      setStatus(orderData.message || "Order creation failed");
      return;
    }

    const options = {
      key: orderData.key,
      amount: orderData.order.amount,
      currency: orderData.order.currency,
      name: "Avijit Fitness Club",
      description: orderData.plan.name,
      order_id: orderData.order.id,

      handler: async function (response) {
        setStatus("Verifying payment...");

        const verifyRes = await fetch("http://localhost:5001/verify-payment", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...response,
            plan: orderData.plan,
            memberName: member.name,
            memberEmail: member.email,
            memberPhone: member.phone,
          }),
        });

        const verifyData = await verifyRes.json();

        if (verifyRes.ok) {
          setStatus(
            `Payment successful! Membership active: ${verifyData.membership.plan.name}`
          );
        } else {
          setStatus(verifyData.message || "Payment verification failed");
        }
      },

      prefill: {
        name: member.name,
        email: member.email,
        contact: member.phone,
      },

      theme: {
        color: "#16a34a",
      },
    };

    const paymentObject = new window.Razorpay(options);
    paymentObject.open();
  }

  return (
    <div className="page">
      <div className="hero">
        <h1>Gym Membership Payment</h1>
        <p>Choose a plan and pay with Razorpay test checkout.</p>
      </div>

      <div className="form-box">
        <input
          type="text"
          placeholder="Member name"
          value={member.name}
          onChange={(e) => setMember({ ...member, name: e.target.value })}
        />

        <input
          type="email"
          placeholder="Member email"
          value={member.email}
          onChange={(e) => setMember({ ...member, email: e.target.value })}
        />

        <input
          type="text"
          placeholder="Phone number"
          value={member.phone}
          onChange={(e) => setMember({ ...member, phone: e.target.value })}
        />
      </div>

      <div className="plans">
        {plans.map((plan) => (
          <div className="card" key={plan.id}>
            <h2>{plan.name}</h2>
            <p>{plan.duration}</p>
            <h3>₹{plan.price / 100}</h3>
            <button onClick={() => buyPlan(plan.id)}>Pay Now</button>
          </div>
        ))}
      </div>

      {status && <div className="status">{status}</div>}
    </div>
  );
}

export default App;