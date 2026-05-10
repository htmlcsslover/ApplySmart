# Table Tracker Files

- `state.js` keeps the shared table state and localStorage save helper.
- `display.js` handles search, sorting, and display ordering.
- `statusStyles.js` maps application statuses to badge classes.
- `render.js` renders the table, pagination, bulk delete bar, and Clear All button state.
- `rowActions.js` handles row selection, edit/delete action rows, and multi-select mode.
- `form.js` handles the add/edit application form.
- `modals.js` handles delete and Clear All confirmation modals.
- `events.js` connects HTML buttons, forms, pagination, search, and filters to functions.
- `init.js` starts the table by binding events and rendering.

`page/dashboard.html` links these files in this order.
