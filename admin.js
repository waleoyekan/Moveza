import { auth, db, storage } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";
import { collection, doc, setDoc, getDoc, onSnapshot, deleteDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-storage.js";

const formatNaira = (n) => "\u20A6" + n.toLocaleString("en-NG");

let currentUserRole = null;
let cars = [];
let bookings = [];

// Auth State Listener
onAuthStateChanged(auth, async (user) => {
  if (user) {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (userDoc.exists() && userDoc.data().role === "admin") {
      currentUserRole = "admin";
      initAdmin();
    } else {
      // Not an admin, redirect
      window.location.href = "index.html";
    }
  } else {
    // Not logged in, redirect
    window.location.href = "index.html";
  }
});

function initAdmin() {
  // Listen to Cars
  onSnapshot(collection(db, "cars"), (snapshot) => {
    cars = [];
    snapshot.forEach((doc) => cars.push({ id: doc.id, ...doc.data() }));
    cars.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    renderListings();
  }, (error) => {
    console.error("Error listening to cars:", error);
  });

  // Listen to Bookings
  onSnapshot(collection(db, "bookings"), (snapshot) => {
    bookings = [];
    snapshot.forEach((doc) => bookings.push({ id: doc.id, ...doc.data() }));
    bookings.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    renderBookings();
  }, (error) => {
    console.error("Error listening to bookings:", error);
  });

  // Handle Add Car Form
  document.getElementById("addCarForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = new FormData(form);
    const file = data.get("imageFile");

    if (!file || file.size === 0) {
      alert("Please select an image.");
      return;
    }

    try {
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn.textContent;
      submitBtn.textContent = "Uploading...";
      submitBtn.disabled = true;

      const ext = file.name.split('.').pop();
      const fileName = `cars/${Date.now()}.${ext}`;
      const storageRef = ref(storage, fileName);
      
      await uploadBytes(storageRef, file);
      const imageUrl = await getDownloadURL(storageRef);

      const newCar = {
        name: data.get("name"),
        type: data.get("type"),
        pricePerDay: Number(data.get("price")),
        seats: Number(data.get("seats")),
        transmission: data.get("transmission"),
        location: data.get("location"),
        whatsapp: data.get("whatsapp"),
        image: imageUrl,
        rating: 5.0,
        trips: 0,
        status: "approved", // Admin listed cars are auto-approved
        createdAt: Date.now()
      };
      
      const carId = "car-" + Date.now();
      await setDoc(doc(db, "cars", carId), newCar);

      closeModals();
      form.reset();
      submitBtn.textContent = originalText;
      submitBtn.disabled = false;
    } catch(err) {
      console.error("Add Car Error:", err);
      alert("Error adding car: " + err.message + "\nCheck if Firebase Storage is enabled in your console.");
      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Save Car";
      }
    }
  });
}

function renderListings() {
  const tbody = document.getElementById("listingsTableBody");
  tbody.innerHTML = cars.map(car => `
    <tr>
      <td><img src="${car.image}" class="car-thumb" /></td>
      <td>
        <div style="font-weight: 500;">${car.name}</div>
        <div style="font-size: 12px; color: #6b7280;">${car.type}</div>
      </td>
      <td>${car.whatsapp || 'N/A'}</td>
      <td>${formatNaira(car.pricePerDay)}/day</td>
      <td><span class="status-badge ${car.status || 'approved'}">${car.status || 'approved'}</span></td>
      <td>
        <div class="action-btns" style="flex-wrap: wrap;">
          ${(!car.status || car.status === 'pending') ? `
            <button class="btn btn--primary btn--sm" onclick="window.updateStatus('${car.id}', 'approved')" style="padding: 4px 12px;">Approve</button>
            <button class="btn btn--danger btn--sm" onclick="window.updateStatus('${car.id}', 'rejected')" style="padding: 4px 12px; background: #ef4444;">Reject</button>
          ` : ''}
          ${car.ownerEmail ? `
            <a href="mailto:${car.ownerEmail}?subject=${encodeURIComponent(`Update on your Car Listing: ${car.name}`)}&body=${encodeURIComponent(`Hello, \n\nYour car listing for the ${car.name} has been reviewed.\n\nStatus: [Approved / Rejected]\n\nRegards,\nMoveza Admin`)}" class="btn btn--outline btn--sm" style="padding: 4px 12px;">Email Owner</a>
          ` : ''}
          <button class="btn btn--outline btn--sm" onclick="window.deleteCar('${car.id}')" style="padding: 4px 12px;">Delete</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function renderBookings() {
  const tbody = document.getElementById("bookingsTableBody");
  tbody.innerHTML = bookings.map(b => `
    <tr>
      <td>${b.carName}</td>
      <td>${b.customerEmail}</td>
      <td>${new Date(b.startDate).toLocaleDateString()}</td>
      <td>${new Date(b.endDate).toLocaleDateString()}</td>
      <td style="font-weight: 500;">${formatNaira(b.totalPrice)}</td>
      <td>
        <a href="https://wa.me/${b.customerWhatsApp}?text=${encodeURIComponent(`Hi! Your booking for the ${b.carName} from ${new Date(b.startDate).toLocaleDateString()} to ${new Date(b.endDate).toLocaleDateString()} is confirmed. Total: ${formatNaira(b.totalPrice)}.`)}" target="_blank" class="btn btn--primary btn--sm" style="padding: 4px 12px; margin-right: 4px;">WhatsApp</a>
        <button class="btn btn--danger btn--sm" onclick="window.deleteBooking('${b.id}')" style="padding: 4px 12px; background: #ef4444;">Delete</button>
      </td>
    </tr>
  `).join("");
}

window.updateStatus = async function(id, status) {
  try {
    await updateDoc(doc(db, "cars", id), { status });
  } catch (err) {
    alert("Error updating status: " + err.message);
  }
};

window.deleteCar = async function(id) {
  if (confirm("Are you sure you want to delete this car?")) {
    try {
      await deleteDoc(doc(db, "cars", id));
    } catch(err) {
      alert("Error deleting car: " + err.message);
    }
  }
};

window.deleteBooking = async function(id) {
  if (confirm("Are you sure you want to delete this booking?")) {
    try {
      await deleteDoc(doc(db, "bookings", id));
    } catch(err) {
      alert("Error deleting booking: " + err.message);
    }
  }
};
