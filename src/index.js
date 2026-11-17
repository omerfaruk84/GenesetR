import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
// The store first: its modules import each other in a circle (settings slices ->
// store/api -> store), which only works when store.js starts the evaluation.
import { store } from "./store/store";
import { Application } from "./application";
import "@oliasoft-open-source/react-ui-library/dist/global.css";

// Disable console.log in production
if (process.env.NODE_ENV === "production") {
  console.log = function () {};
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <Provider store={store}>
    <Application />
  </Provider>
);
