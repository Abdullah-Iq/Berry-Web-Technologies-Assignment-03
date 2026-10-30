/* Berry Assignment 03 — CRUD, Local Storage, search/filter and Axios API */
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("record-form");
  const recordsList = document.getElementById("records-list");
  if (!form || !recordsList) return;

  const STORAGE_KEY = "berryRecordsV1";
  const titleInput = document.getElementById("record-title");
  const categoryInput = document.getElementById("record-category");
  const priorityInput = document.getElementById("record-priority");
  const descriptionInput = document.getElementById("record-description");
  const idInput = document.getElementById("record-id");
  const searchInput = document.getElementById("record-search");
  const filterInput = document.getElementById("record-filter");
  const status = document.getElementById("record-form-status");
  const cancelButton = document.getElementById("cancel-edit");

  const readStorage = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      console.error("Could not read saved records:", error);
      return [];
    }
  };

  let records = readStorage();

  const saveStorage = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      document.getElementById("storage-status").textContent = "Saved";
      document.getElementById("storage-status").className = "mt-2 text-xl font-black text-emerald-600";
    } catch (error) {
      document.getElementById("storage-status").textContent = "Unavailable";
      document.getElementById("storage-status").className = "mt-2 text-xl font-black text-rose-600";
      status.textContent = "Your browser could not save the records. Check Local Storage permissions.";
    }
  };

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));

  const updateSummary = () => {
    const categories = [...new Set(records.map(record => record.category))];
    document.getElementById("total-count").textContent = records.length;
    document.getElementById("category-count").textContent = categories.length;
    // some() and every() are used for additional record validation/status checks.
    const hasHighPriority = records.some(record => record.priority === "High");
    const allTitlesValid = records.length === 0 || records.every(record => record.title && record.title.trim().length > 0);
    document.getElementById("storage-status").textContent = allTitlesValid ? (hasHighPriority ? "Saved · Priority" : "Saved") : "Check records";
  };

  const renderRecords = () => {
    const query = searchInput.value.trim().toLowerCase();
    const category = filterInput.value;
    const visibleRecords = records.filter(record => {
      const matchesText = [record.title, record.category, record.description, record.priority]
        .some(value => String(value || "").toLowerCase().includes(query));
      const matchesCategory = category === "All" || record.category === category;
      return matchesText && matchesCategory;
    });

    document.getElementById("result-count").textContent = `${visibleRecords.length} of ${records.length} record${records.length === 1 ? "" : "s"} shown`;
    if (!visibleRecords.length) {
      recordsList.innerHTML = `<div class="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">${records.length ? "No records match your search/filter." : "No records yet. Add your first record using the form."}</div>`;
      updateSummary();
      return;
    }

    recordsList.innerHTML = visibleRecords.map(record => `
      <article class="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-rose-200 hover:shadow-sm">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="break-words font-bold text-slate-900">${escapeHTML(record.title)}</h3>
              <span class="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700">${escapeHTML(record.category)}</span>
              <span class="rounded-full ${record.priority === "High" ? "bg-rose-50 text-rose-700" : record.priority === "Low" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"} px-2.5 py-1 text-[11px] font-bold">${escapeHTML(record.priority)} priority</span>
            </div>
            <p class="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-500">${escapeHTML(record.description || "No description provided.")}</p>
            <p class="mt-3 text-[11px] text-slate-400">Created: ${escapeHTML(new Date(record.createdAt).toLocaleString())}</p>
          </div>
          <div class="flex shrink-0 gap-2">
            <button type="button" data-action="edit" data-id="${escapeHTML(record.id)}" class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:border-violet-300 hover:text-violet-700">Edit</button>
            <button type="button" data-action="delete" data-id="${escapeHTML(record.id)}" class="rounded-lg border border-rose-100 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50">Delete</button>
          </div>
        </div>
      </article>`).join("");
    updateSummary();
  };

  const resetForm = () => {
    form.reset();
    idInput.value = "";
    document.getElementById("record-form-title").textContent = "Add a record";
    document.getElementById("save-record").textContent = "＋ Save record";
    cancelButton.classList.add("hidden");
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    const title = titleInput.value.trim();
    if (!title) {
      status.textContent = "Please enter a record title.";
      titleInput.focus();
      return;
    }

    if (idInput.value) {
      const existing = records.find(record => record.id === idInput.value);
      if (existing) {
        existing.title = title;
        existing.category = categoryInput.value;
        existing.priority = priorityInput.value;
        existing.description = descriptionInput.value.trim();
        existing.updatedAt = new Date().toISOString();
        status.textContent = "✓ Record updated successfully.";
      }
    } else {
      const newRecord = {
        id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        title,
        category: categoryInput.value,
        priority: priorityInput.value,
        description: descriptionInput.value.trim(),
        createdAt: new Date().toISOString()
      };
      records.unshift(newRecord);
      status.textContent = "✓ New record added successfully.";
    }
    saveStorage();
    resetForm();
    renderRecords();
  });

  recordsList.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const record = records.find(item => item.id === button.dataset.id);
    if (!record) return;

    if (button.dataset.action === "edit") {
      idInput.value = record.id;
      titleInput.value = record.title;
      categoryInput.value = record.category;
      priorityInput.value = record.priority;
      descriptionInput.value = record.description || "";
      document.getElementById("record-form-title").textContent = "Update record";
      document.getElementById("save-record").textContent = "Save changes";
      cancelButton.classList.remove("hidden");
      status.textContent = "Editing selected record.";
      titleInput.focus();
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (button.dataset.action === "delete") {
      if (!window.confirm(`Delete "${record.title}"?`)) return;
      records = records.filter(item => item.id !== record.id);
      saveStorage();
      if (idInput.value === record.id) resetForm();
      status.textContent = "Record deleted.";
      renderRecords();
    }
  });

  cancelButton.addEventListener("click", () => {
    resetForm();
    status.textContent = "Edit cancelled.";
  });

  searchInput.addEventListener("input", renderRecords);
  filterInput.addEventListener("change", renderRecords);
  document.getElementById("clear-search").addEventListener("click", () => {
    searchInput.value = "";
    filterInput.value = "All";
    renderRecords();
  });

  saveStorage();
  renderRecords();

  // Task 2: Axios GET request to a free public JSON API (no API key required).
  const apiStatus = document.getElementById("api-status");
  const apiProducts = document.getElementById("api-products");
  const loadProducts = async () => {
    apiStatus.textContent = "Loading products from DummyJSON...";
    apiStatus.className = "mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600";
    apiProducts.innerHTML = "";
    try {
      const response = await axios.get("https://dummyjson.com/products?limit=8&select=title,description,price,thumbnail,category,rating");
      const products = response.data.products || [];
      if (!products.length) throw new Error("The API returned no products.");
      apiProducts.innerHTML = products.map(product => `
        <article class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div class="grid h-40 place-items-center bg-slate-50 p-4">
            <img src="${escapeHTML(product.thumbnail)}" alt="${escapeHTML(product.title)}" loading="lazy" class="h-full max-w-full object-contain"/>
          </div>
          <div class="p-4">
            <p class="text-[11px] font-bold uppercase tracking-wide text-violet-600">${escapeHTML(product.category)}</p>
            <h3 class="mt-2 line-clamp-2 min-h-12 font-bold">${escapeHTML(product.title)}</h3>
            <p class="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500">${escapeHTML(product.description)}</p>
            <div class="mt-4 flex items-center justify-between gap-2">
              <span class="text-lg font-black text-rose-600">$${Number(product.price).toFixed(2)}</span>
              <span class="text-xs font-semibold text-amber-600">★ ${Number(product.rating).toFixed(1)}</span>
            </div>
          </div>
        </article>`).join("");
      apiStatus.textContent = `✓ Successfully loaded ${products.length} products using Axios GET.`;
      apiStatus.className = "mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700";
    } catch (error) {
      console.error("API request failed:", error);
      apiStatus.textContent = "Unable to load API data right now. Please check your internet connection and try again.";
      apiStatus.className = "mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700";
    }
  };

  document.getElementById("reload-api").addEventListener("click", loadProducts);
  loadProducts();
});
