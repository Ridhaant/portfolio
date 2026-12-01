import type { ReactNode } from 'react';

/** Adapted from Magic UI Terminal, listed by 21st.dev. See the MIT notice. */
export default function BootTerminal({ children }: { children: ReactNode }) {
  return (
    <div className="boot-window">
      <div className="boot-window-header">
        <div className="boot-title-group">
          <div className="boot-chrome" aria-hidden="true"><i /><i /><i /></div>
          <span id="boot-title">AlgoStack terminal</span>
        </div>
        <span>Startup replay</span>
      </div>
      <div className="boot-window-body" aria-hidden="true">{children}</div>
      <div className="boot-window-footer">
        <span>Illustrated startup · Sample data</span>
        <button type="button" data-boot-skip>Skip intro</button>
      </div>
    </div>
  );
}
