// The regular build talks to the Node server, so it has no in-browser backend.
export const demoApi = () => Promise.reject(Error("Demo backend not built."));
export const resetDemo = () => {};
