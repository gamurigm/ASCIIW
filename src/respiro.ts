// setTimeout se frena a una vez por segundo cuando la página no se ve. Un mensaje, no.
const canal = new MessageChannel();
export const respiro = () =>
  new Promise<void>((r) => {
    canal.port1.onmessage = () => r();
    canal.port2.postMessage(0);
  });
