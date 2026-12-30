export function serviceListen<Server>(serve: (port: number) => Server, port: number): Server {
  try {
    return serve(port);
  } catch (error) {
    if (port === 0) {
      throw error;
    }

    return serve(0);
  }
}
