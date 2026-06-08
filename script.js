import { auth, db, storage, googleProvider } from "./firebase-config.js";
import { signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";
import { collection, doc, setDoc, getDoc, onSnapshot, deleteDoc } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-storage.js";

/* ---------- Data ---------- */
const initialCars = [
  { id: "lexus-rx-350", name: "Lexus RX 350", type: "Luxury SUV", image: "cars/lexus.png", location: "Lekki, Lagos", seats: 5, transmission: "Automatic", pricePerDay: 75000, rating: 4.9, trips: 128, badge: "Top rated", status: "approved" },
  { id: "mercedes-gle", name: "Mercedes-Benz GLE", type: "Premium SUV", image: "cars/mercedes.png", location: "Maitama, Abuja", seats: 5, transmission: "Automatic", pricePerDay: 95000, rating: 4.8, trips: 86, status: "approved" },
  { id: "toyota-camry", name: "Toyota Camry", type: "Sedan", image: "cars/camry.png", location: "GRA, Port Harcourt", seats: 5, transmission: "Automatic", pricePerDay: 42000, rating: 4.7, trips: 213, status: "approved" },
  { id: "toyota-corolla", name: "Toyota Corolla", type: "Economy", image: "cars/corolla.png", location: "Ikeja, Lagos", seats: 5, transmission: "Automatic", pricePerDay: 32000, rating: 4.8, trips: 341, badge: "Best value", status: "approved" },
  { id: "toyota-hilux", name: "Toyota Hilux", type: "Pickup", image: "cars/hilux.png", location: "Wuse, Abuja", seats: 5, transmission: "Manual", pricePerDay: 58000, rating: 4.6, trips: 64, status: "approved" },
  { id: "land-cruiser", name: "Toyota Land Cruiser", type: "Full-size SUV", image: "cars/hero-suv.png", location: "Victoria Island, Lagos", seats: 7, transmission: "Automatic", pricePerDay: 120000, rating: 5.0, trips: 47, badge: "Chauffeur available", status: "approved" },
];

let cars = [];
let currentUser = null;

const filters = ["All", "Economy", "Sedan", "Luxury SUV", "Premium SUV", "Pickup", "Full-size SUV"];

const steps = [
  { title: "Find your car", desc: "Browse verified cars near you and filter by city, price and type.", icon: '<circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="m20 20-3-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { title: "Book in minutes", desc: "Pick your dates and pay securely with card, transfer or USSD.", icon: '<rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M3 9h18M8 3v4M16 3v4M8.5 14l2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
  { title: "Pick up & drive", desc: "Meet your host or get the car delivered to your doorstep.", icon: '<path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 11h16a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-1v1.5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1V17H9v1.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V17H5a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' },
  { title: "Drive protected", desc: "Every trip is covered by insurance and 24/7 roadside support.", icon: '<path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
];

const hostBenefits = [
  "Earn up to \u20A6450,000 a month per car",
  "You set your own price and availability",
  "Verified renters and full insurance cover",
  "Get paid weekly, straight to your bank",
];

const cities = [
  { name: "Lagos", cars: 1240 }, { name: "Abuja", cars: 680 }, { name: "Port Harcourt", cars: 320 }, { name: "Ibadan", cars: 180 },
  { name: "Enugu", cars: 90 }, { name: "Benin City", cars: 75 }, { name: "Kano", cars: 60 }, { name: "Uyo", cars: 45 },
];

const footerGroups = [
  { title: "Rent", links: ["Browse cars", "Cities", "Long-term rentals", "Airport pickup"] },
  { title: "Host", links: ["List your car", "Host guide", "Insurance", "Earnings calculator"] },
  { title: "Company", links: ["About us", "Careers", "Press", "Contact"] },
  { title: "Support", links: ["Help center", "Safety", "Terms", "Privacy"] },
];

/* ---------- Helpers ---------- */
const formatNaira = (n) => "\u20A6" + n.toLocaleString("en-NG");
const $ = (sel) => document.querySelector(sel);

const PIN_PATH = '<path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10" r="2.5" stroke="currentColor" stroke-width="1.8"/>';
const pinSvg = (w) => `<svg viewBox="0 0 24 24" fill="none" width="${w}" height="${w}">${PIN_PATH}</svg>`;
const USERS = '<svg viewBox="0 0 24 24" fill="none"><circle cx="9" cy="8" r="3" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.5M21 20a5.5 5.5 0 0 0-4-5.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const GAUGE = '<svg viewBox="0 0 24 24" fill="none"><path d="M4 16a8 8 0 1 1 16 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="m12 14 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const STAR = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.3 6.9.6-5.2 4.6 1.6 6.8L12 17.3 5.8 20.3l1.6-6.8L2.2 8.9l6.9-.6L12 2z"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none"><path d="m5 12 4 4 10-10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---------- Render: cars ---------- */
function carCard(car) {
  return `
    <article class="car">
      <div class="car__media">
        <img src="${car.image}" alt="${car.name} available to rent" loading="lazy" />
        ${car.badge ? `<span class="car__badge">${car.badge}</span>` : ""}
      </div>
      <div class="car__body">
        <div class="car__top">
          <div>
            <h3 class="car__name">${car.name}</h3>
            <p class="car__type">${car.type}</p>
          </div>
          <span class="car__rating">${STAR}${car.rating}</span>
        </div>
        <div class="car__meta">${pinSvg(14)}${car.location}</div>
        <div class="car__specs">
          <span>${USERS}${car.seats} seats</span>
          <span>${GAUGE}${car.transmission}</span>
          <span>${car.trips} trips</span>
        </div>
        <div class="car__foot">
          <p class="car__price">${formatNaira(car.pricePerDay)}<small> / day</small></p>
          <button class="btn btn--primary btn--sm" onclick="window.openBookModal('${car.id}')">Book Now</button>
        </div>
      </div>
    </article>`;
}

let activeFilter = "All";

function renderCars() {
  const grid = $("#carGrid");
  // Only show approved cars to the public
  let approvedCars = cars.filter(c => c.status === "approved" || !c.status);
  const list = activeFilter === "All" ? approvedCars : approvedCars.filter((c) => c.type === activeFilter);
  grid.innerHTML = list.map(carCard).join("");
}

function renderFilters() {
  const wrap = $("#filters");
  wrap.innerHTML = filters
    .map(
      (f) =>
        `<button class="filter${f === activeFilter ? " is-active" : ""}" data-filter="${f}" role="tab" aria-selected="${f === activeFilter}">${f}</button>`
    )
    .join("");
  wrap.querySelectorAll(".filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter;
      renderFilters();
      renderCars();
    });
  });
}

/* ---------- Render: steps ---------- */
function renderSteps() {
  $("#stepsGrid").innerHTML = steps
    .map(
      (s, i) => `
      <div class="step">
        <span class="step__num">0${i + 1}</span>
        <span class="step__icon"><svg viewBox="0 0 24 24" fill="none" class="icon">${s.icon}</svg></span>
        <h3>${s.title}</h3>
        <p>${s.desc}</p>
      </div>`
    )
    .join("");
}

/* ---------- Render: host benefits ---------- */
function renderHostBenefits() {
  $("#hostBenefits").innerHTML = hostBenefits
    .map((b) => `<li><span class="check">${CHECK}</span>${b}</li>`)
    .join("");
}

/* ---------- Render: cities ---------- */
function renderCities() {
  $("#citiesGrid").innerHTML = cities
    .map(
      (c) => `
      <a href="#fleet" class="city">
        <span class="city__name"><span class="city__icon"><svg viewBox="0 0 24 24" fill="none" class="icon">${PIN_PATH}</svg></span>${c.name}</span>
        <span class="city__count">${c.cars}</span>
      </a>`
    )
    .join("");
}

/* ---------- Render: footer ---------- */
function renderFooter() {
  $("#footerLinks").innerHTML = footerGroups
    .map(
      (g) => `
      <div class="footer__col">
        <h3>${g.title}</h3>
        <ul>${g.links.map((l) => `<li><a href="#">${l}</a></li>`).join("")}</ul>
      </div>`
    )
    .join("");
  $("#year").textContent = new Date().getFullYear();
}

/* ---------- Mobile menu ---------- */
function initMenu() {
  const toggle = $("#menuToggle");
  const nav = $("#mobileNav");
  const icon = $("#menuIcon");
  const openIcon = '<path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
  const closeIcon = '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';

  function setOpen(open) {
    nav.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    icon.innerHTML = open ? closeIcon : openIcon;
  }

  toggle.addEventListener("click", () => setOpen(nav.hidden));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
}

/* ---------- Search (demo) ---------- */
function initSearch() {
  $("#searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    document.querySelector("#fleet").scrollIntoView({ behavior: "smooth" });
  });
}

/* ---------- Auth & Modals ---------- */
function updateAuthUI() {
  const actions = $("#headerActions");
  const mobileActions = $("#mobileNavActions");

  if (currentUser) {
    const isAd = currentUser.role === "admin";
    const ui = `
      <span style="font-size: 0.85rem; font-weight: 500; margin-right: 12px; display: none; @media(min-width: 768px) { display: inline; }">Hi, ${currentUser.name.split(" ")[0]}</span>
      ${isAd ? `<a href="admin.html" class="btn btn--primary btn--sm" style="margin-right:8px;">Admin Dashboard</a>` : ""}
      <button class="btn btn--outline btn--sm" onclick="window.logout()">Log out</button>
    `;
    actions.innerHTML = ui;
    mobileActions.innerHTML = `
      ${isAd ? `<a href="admin.html" class="btn btn--primary" style="margin-bottom:8px;">Admin Dashboard</a>` : ""}
      <button class="btn btn--outline" onclick="window.logout()">Log out</button>
    `;
  } else {
    const ui = `
      <button class="btn btn--ghost btn--sm" onclick="window.openModal('loginModal')">Log in</button>
      <button class="btn btn--primary btn--sm" onclick="window.openModal('signupModal')">Sign up</button>
    `;
    const mobileUi = `
      <button class="btn btn--outline" onclick="window.openModal('loginModal')">Log in</button>
      <button class="btn btn--primary" onclick="window.openModal('signupModal')">Sign up</button>
    `;
    actions.innerHTML = ui;
    mobileActions.innerHTML = mobileUi;
  }
}

window.logout = async function() {
  await signOut(auth);
}

window.handleListCarClick = function() {
  if (currentUser) {
    window.openModal("addCarModal");
  } else {
    window.openModal("loginModal");
  }
}

window.openModal = function(id) {
  window.closeModals();
  const backdrop = $("#modalBackdrop");
  const modal = $("#" + id);
  if (backdrop && modal) {
    backdrop.hidden = false;
    modal.hidden = false;
  }
}

window.closeModals = function() {
  const backdrop = $("#modalBackdrop");
  if (backdrop) backdrop.hidden = true;
  document.querySelectorAll(".modal").forEach((m) => (m.hidden = true));
}

let activeBookingCar = null;

window.openBookModal = function(carId) {
  if (!currentUser) {
    window.openModal("loginModal");
    return;
  }
  
  const car = cars.find(c => c.id === carId);
  if (!car) return;
  
  activeBookingCar = car;
  document.getElementById("bookCarId").value = car.id;
  document.getElementById("bookCarName").textContent = car.name + " (" + formatNaira(car.pricePerDay) + "/day)";
  document.getElementById("bookCustomerWhatsApp").value = "";
  document.getElementById("bookStartDate").value = "";
  document.getElementById("bookEndDate").value = "";
  document.getElementById("bookTotalPrice").textContent = "Select dates";
  
  window.openModal("bookModal");
}

function initForms() {
  // Booking Form Calculation Logic
  const startDateInput = document.getElementById("bookStartDate");
  const endDateInput = document.getElementById("bookEndDate");
  
  function calculateTotal() {
    if (!activeBookingCar || !startDateInput.value || !endDateInput.value) return;
    const start = new Date(startDateInput.value);
    const end = new Date(endDateInput.value);
    const diffTime = end - start;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays > 0) {
      document.getElementById("bookTotalPrice").textContent = formatNaira(diffDays * activeBookingCar.pricePerDay);
    } else {
      document.getElementById("bookTotalPrice").textContent = "Invalid dates";
    }
  }

  startDateInput?.addEventListener("change", calculateTotal);
  endDateInput?.addEventListener("change", calculateTotal);

  $("#bookForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeBookingCar || !currentUser) return;

    const start = new Date(startDateInput.value);
    const end = new Date(endDateInput.value);
    const diffTime = end - start;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays <= 0) {
      alert("Please select valid dates. End date must be after start date.");
      return;
    }

    const totalPrice = diffDays * activeBookingCar.pricePerDay;

    try {
      const submitBtn = e.target.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = "Booking...";

      const bookingId = "book-" + Date.now();
      await setDoc(doc(db, "bookings", bookingId), {
        carId: activeBookingCar.id,
        carName: activeBookingCar.name,
        customerId: currentUser.uid,
        customerEmail: currentUser.email,
        customerWhatsApp: document.getElementById("bookCustomerWhatsApp").value,
        startDate: startDateInput.value,
        endDate: endDateInput.value,
        totalPrice: totalPrice,
        createdAt: Date.now()
      });

      alert("Booking confirmed successfully! The host will contact you shortly.");
      window.closeModals();
      e.target.reset();
      submitBtn.disabled = false;
      submitBtn.textContent = "Confirm Booking";
    } catch (err) {
      alert("Error booking car: " + err.message);
      e.target.querySelector('button[type="submit"]').disabled = false;
      e.target.querySelector('button[type="submit"]').textContent = "Confirm Booking";
    }
  });

  $("#loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const email = data.get("email");
    const pwd = data.get("password");
    try {
      const submitBtn = e.target.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = "Logging in...";
      await signInWithEmailAndPassword(auth, email, pwd);
      window.closeModals();
      e.target.reset();
      submitBtn.disabled = false;
      submitBtn.textContent = "Log in";
    } catch (err) {
      alert("Error logging in: " + err.message);
      e.target.querySelector('button[type="submit"]').disabled = false;
      e.target.querySelector('button[type="submit"]').textContent = "Log in";
    }
  });

  $("#googleLoginBtn")?.addEventListener("click", async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      window.closeModals();
    } catch (err) {
      alert("Error with Google Sign-in: " + err.message);
    }
  });

  $("#signupForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    const name = data.get("name");
    const email = data.get("email");
    const pwd = data.get("password");
    try {
      const submitBtn = e.target.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating account...";

      const userCredential = await createUserWithEmailAndPassword(auth, email, pwd);
      const user = userCredential.user;
      const role = email === "admin@moveza.com" ? "admin" : "user";
      
      await setDoc(doc(db, "users", user.uid), {
        name,
        email,
        role
      });
      
      window.closeModals();
      e.target.reset();
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign up";
    } catch (err) {
      alert("Error signing up: " + err.message);
      e.target.querySelector('button[type="submit"]').disabled = false;
      e.target.querySelector('button[type="submit"]').textContent = "Sign up";
    }
  });

  $("#addCarForm")?.addEventListener("submit", async (e) => {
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
      submitBtn.textContent = "Uploading image...";
      submitBtn.disabled = true;

      const ext = file.name.split('.').pop();
      const fileName = `cars/${Date.now()}.${ext}`;
      const storageRef = ref(storage, fileName);
      
      await uploadBytes(storageRef, file);
      submitBtn.textContent = "Saving car...";
      
      const imageUrl = await getDownloadURL(storageRef);

      const newCar = {
        name: data.get("name"),
        type: data.get("type"),
        pricePerDay: Number(data.get("price")),
        seats: Number(data.get("seats")),
        transmission: data.get("transmission"),
        location: data.get("location"),
        whatsapp: data.get("whatsapp"),
        ownerEmail: currentUser?.email || "unknown@moveza.com",
        image: imageUrl,
        rating: 5.0,
        trips: 0,
        status: "pending", // Users listing a car sets it to pending
        createdAt: Date.now()
      };
      
      const carId = "car-" + Date.now();
      await setDoc(doc(db, "cars", carId), newCar);

      alert("Car listed successfully! It is now pending admin approval.");
      window.closeModals();
      form.reset();
      submitBtn.textContent = originalText;
      submitBtn.disabled = false;
    } catch(err) {
      console.error("Add Car Error:", err);
      alert("Error adding car: " + err.message + "\nCheck if Firebase Storage is enabled in your console.");
      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "List Car";
      }
    }
  });
}

/* ---------- Firebase Listeners ---------- */

async function seedInitialCars() {
  try {
    for (const car of initialCars) {
      const { id, ...data } = car;
      await setDoc(doc(db, "cars", id), data);
    }
  } catch (err) {
    console.error("Failed to seed initial cars. Check Firestore permissions.", err);
    if (err.message.includes("permission")) {
      alert("Firestore Permission Denied. Please update your Firestore Security Rules to allow read/write access.");
    }
  }
}

onSnapshot(collection(db, "cars"), (snapshot) => {
  cars = [];
  snapshot.forEach((doc) => {
    cars.push({ id: doc.id, ...doc.data() });
  });
  
  if (cars.length === 0) {
    seedInitialCars();
  } else {
    // Sort cars by createdAt descending, if exists
    cars.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    renderCars();
  }
}, (error) => {
  console.error("Error listening to cars collection:", error);
  if (error.message.includes("permission")) {
    alert("Firestore Error: Missing permissions. Please update your Firestore Security Rules.");
  }
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      let role = "user";
      let name = user.displayName || user.email;
      
      if (userDoc.exists()) {
        role = userDoc.data().role;
        name = userDoc.data().name || name;
      } else {
        role = user.email === "admin@moveza.com" ? "admin" : "user";
        await setDoc(doc(db, "users", user.uid), {
          email: user.email,
          name: name,
          role: role
        });
      }
      
      currentUser = { uid: user.uid, email: user.email, name, role };
    } catch (err) {
      console.error("Error fetching user data:", err);
      currentUser = { uid: user.uid, email: user.email, name: user.displayName || user.email, role: "user" };
    }
  } else {
    currentUser = null;
  }
  updateAuthUI();
});

/* ---------- Init ---------- */
renderFilters();
renderSteps();
renderHostBenefits();
renderCities();
renderFooter();
initMenu();
initSearch();
initForms();
