(() => {
  const mount = document.querySelector("[data-failover]");
  if (!mount) return;

  mount.innerHTML = `
    <section class="failover" aria-labelledby="failover-title" aria-describedby="failover-guide" data-state="connected">
      <header class="failover-header">
        <div>
          <p class="failover-label">Interactive simulation · sample data</p>
          <h2 id="failover-title">Transport failover</h2>
        </div>
        <p class="failover-badge" data-output="state">Stream connected</p>
      </header>
      <p class="failover-guide" id="failover-guide">Interrupt the ZeroMQ stream to see the reader switch to the latest price in its local JSON snapshot.</p>
      <dl class="failover-readings">
        <div>
          <dt>Market publisher</dt>
          <dd data-output="publisher"></dd>
        </div>
        <div data-path="stream">
          <dt>ZeroMQ event</dt>
          <dd data-output="stream"></dd>
          <dd class="failover-path-note" data-output="stream-note"></dd>
        </div>
        <div data-path="snapshot">
          <dt>JSON snapshot</dt>
          <dd data-output="snapshot"></dd>
          <dd class="failover-path-note" data-output="snapshot-note"></dd>
        </div>
      </dl>
      <p class="failover-result" role="status" data-output="result"></p>
      <div class="failover-controls">
        <button class="button" type="button" data-action="transport">Interrupt transport</button>
        <button class="button" type="button" data-action="tick">Publish next tick</button>
      </div>
    </section>`;

  const panel = mount.querySelector(".failover");
  const outputs = Object.fromEntries(
    [...panel.querySelectorAll("[data-output]")].map((element) => [
      element.dataset.output,
      element,
    ]),
  );
  const transport = panel.querySelector('[data-action="transport"]');
  const nextTick = panel.querySelector('[data-action="tick"]');
  const prices = [246800, 246805, 246820, 246815, 246835, 246825];
  const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  });
  let currentTick = 0;
  let streamTick = 0;
  let state = "connected";

  function reading(index) {
    return `Tick ${index + 1} · ${currency.format(prices[index % prices.length] / 100)}`;
  }

  function render() {
    const interrupted = state === "interrupted";
    const latest = reading(currentTick);
    panel.dataset.state = state;
    outputs.state.textContent = interrupted
      ? "Using snapshot"
      : state === "recovered"
        ? "Stream recovered"
        : "Stream connected";
    outputs.publisher.textContent = latest;
    outputs.stream.textContent = reading(streamTick);
    outputs.snapshot.textContent = latest;
    outputs["stream-note"].textContent = interrupted
      ? "Last event received"
      : "Reader’s active path";
    outputs["snapshot-note"].textContent = interrupted
      ? "Reader’s active path"
      : "Latest value on disk";
    outputs.result.textContent = interrupted
      ? `Reader received ${latest} from the snapshot. Intermediate events can be missed.`
      : `Reader received ${latest} over ZeroMQ.`;
    transport.textContent = interrupted
      ? "Restore transport"
      : "Interrupt transport";
  }

  function publishTick() {
    currentTick += 1;
    if (state !== "interrupted") streamTick = currentTick;
    render();
  }

  transport.addEventListener("click", () => {
    state = state === "interrupted" ? "recovered" : "interrupted";
    publishTick();
  });
  nextTick.addEventListener("click", publishTick);
  render();
})();
