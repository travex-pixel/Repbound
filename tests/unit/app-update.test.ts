import { afterEach, expect, it, vi } from 'vitest';
import { applyWorkerUpdate } from '../../src/ui/useAppUpdate';

afterEach(() => vi.unstubAllGlobals());

function setup(state: ServiceWorkerState) {
  const container = new EventTarget();
  const reload = vi.fn();
  const postMessage = vi.fn();
  const worker = { state, postMessage } as unknown as ServiceWorker;
  vi.stubGlobal('window', { location: { reload } });
  vi.stubGlobal('navigator', { serviceWorker: container });
  return { container, reload, postMessage, worker };
}

it('requests activation and reloads once when the new worker takes control', () => {
  const { container, reload, postMessage, worker } = setup('installed');
  applyWorkerUpdate(worker);
  expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  expect(reload).not.toHaveBeenCalled();
  container.dispatchEvent(new Event('controllerchange'));
  container.dispatchEvent(new Event('controllerchange'));
  expect(reload).toHaveBeenCalledTimes(1);
});

it('accepts an update already activated by another tab', () => {
  const { container, reload, postMessage, worker } = setup('activated');
  applyWorkerUpdate(worker);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(postMessage).not.toHaveBeenCalled();
  container.dispatchEvent(new Event('controllerchange'));
  expect(reload).toHaveBeenCalledTimes(1);
});
