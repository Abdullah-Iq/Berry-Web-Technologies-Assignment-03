# Berry — Web Technologies Assignment 03

## Assignment
Extend the Berry website from Assignments 01 and 02 with JavaScript CRUD operations, Local Storage, search/filter, and Axios API integration.

## Existing project preserved
- Original five Berry pages and responsive Tailwind CSS visual identity
- HTML5 semantic structure
- Shared navigation and footer
- Existing Formspree contact form
- Existing sign-in/sign-up front-end interactions

## Assignment 03 additions
### 1. JavaScript CRUD + Local Storage
Open **Workspace** from the navigation. Users can:
- Create records with title, category, priority and description
- Read and display records dynamically
- Update existing records
- Delete individual records (with confirmation)
- Save and retrieve records using `localStorage.setItem()` and `localStorage.getItem()`
- Search across record fields and filter by category

JavaScript array methods used include `map()`, `filter()`, `find()`, `some()` and `every()`.

### 2. Axios GET + Public API
The Workspace page loads product data from the free DummyJSON Products API:
- Endpoint: `https://dummyjson.com/products?limit=8&select=title,description,price,thumbnail,category,rating`
- Axios CDN: `https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js`
- Request method: `axios.get()`
- Products are rendered dynamically as responsive cards with loading and error states.
- API documentation: https://dummyjson.com/docs/products

## Project structure
```text
Berry-Web-Assignment-02-Semantic-HTML5-main/
├── index.html
├── assets/
│   ├── images/favicon.svg
│   ├── js/
│   │   ├── main.js
│   │   └── workspace.js
│   └── style.css
├── src/
│   └── pages/
│       ├── about.html
│       ├── contact.html
│       ├── signin.html
│       ├── signup.html
│       └── workspace.html
└── README.md
```

## Testing
1. Open `src/pages/workspace.html` through the deployed website.
2. Add at least two records.
3. Edit one record and delete another.
4. Search for a record and filter by category.
5. Refresh the page; saved records should remain.
6. Confirm product cards load from DummyJSON and test the Reload API data button.

**Note:** Local Storage is browser/device-specific. Records do not sync across devices or browsers.
