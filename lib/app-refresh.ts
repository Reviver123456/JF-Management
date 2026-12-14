type AppRefreshHandler = () => void | Promise<void>;

const refreshHandlers = new Set<AppRefreshHandler>();

export function registerAppRefreshHandler(handler: AppRefreshHandler) {
  refreshHandlers.add(handler);

  return () => {
    refreshHandlers.delete(handler);
  };
}

export async function runAppRefresh() {
  const handlers = [...refreshHandlers];

  await Promise.all(handlers.map((handler) => Promise.resolve(handler())));
}