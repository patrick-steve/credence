import type { Borrower, ChainSnapshot } from "@/lib/types";
import { shortAddr, shortHash } from "@/lib/format";

export function BorrowerTable({
  borrowers,
  chain,
}: {
  borrowers: Borrower[];
  chain: ChainSnapshot;
}) {
  const byAddr = new Map(chain.entries.map((e) => [e.address.toLowerCase(), e]));
  const hasCounterfactual = chain.entries.some((e) => typeof e.score_fedavg === "number");

  return (
    <div className="overflow-x-auto -mx-2">
      <table className="w-full text-[14.5px] font-mono">
        <thead>
          <tr className="text-ink-faint text-[11.5px] uppercase tracking-[0.14em] font-serif">
            <th className="text-left py-3 pl-2 font-normal">Borrower</th>
            <th className="text-center py-3 font-normal">True label</th>
            <th className="text-right py-3 font-normal pl-6">
              DP-FedAvg score
              <div className="text-[10px] normal-case tracking-normal text-ink-faint italic">on-chain</div>
            </th>
            <th className="text-center py-3 font-normal">Gate ≥ {chain.threshold}</th>
            {hasCounterfactual && (
              <>
                <th className="text-right py-3 font-normal pl-8">
                  FedAvg score
                  <div className="text-[10px] normal-case tracking-normal text-ink-faint italic">counterfactual</div>
                </th>
                <th className="text-center py-3 font-normal">Gate (FedAvg)</th>
              </>
            )}
            <th className="text-left py-3 pl-8 font-normal">Tx</th>
          </tr>
        </thead>
        <tbody>
          {borrowers.map((b) => {
            const onchain = byAddr.get(b.address.toLowerCase());
            const dpScore = onchain?.score ?? b.score;
            const fedScore = onchain?.score_fedavg ?? b.score_fedavg;
            const dpAllow = onchain?.allow ?? (dpScore >= chain.threshold);
            const fedAllow =
              onchain?.counterfactual_allow_fedavg ??
              (typeof fedScore === "number" ? fedScore >= chain.threshold : undefined);
            const flipped =
              typeof fedAllow === "boolean" && fedAllow !== dpAllow;
            return (
              <tr
                key={b.address}
                className="border-t border-rule-soft"
              >
                <td className="py-3 pl-2">
                  <span title={b.address}>{shortAddr(b.address)}</span>
                </td>
                <td className="py-3 text-center text-ink-2">
                  {b.true_label === 1 ? "default" : "good"}
                </td>
                <td className="py-3 text-right pl-6">{dpScore}</td>
                <td className="py-3 text-center">
                  {dpAllow ? (
                    <span className="text-ink">allow</span>
                  ) : (
                    <span className="text-accent-dp">deny</span>
                  )}
                </td>
                {hasCounterfactual && (
                  <>
                    <td className="py-3 text-right pl-8 text-ink-2">
                      {typeof fedScore === "number" ? fedScore : "—"}
                    </td>
                    <td className="py-3 text-center">
                      {fedAllow === undefined ? (
                        <span className="text-ink-faint">—</span>
                      ) : fedAllow ? (
                        <span className="text-ink-2">allow</span>
                      ) : (
                        <span className="text-accent-dp">deny</span>
                      )}
                      {flipped && (
                        <span className="ml-2 text-[10px] italic text-accent-dp tracking-normal">
                          ↕ flipped
                        </span>
                      )}
                    </td>
                  </>
                )}
                <td className="py-3 pl-8 text-ink-faint">
                  {onchain ? (
                    <span title={onchain.tx_hash}>{shortHash(onchain.tx_hash)}</span>
                  ) : (
                    <span className="italic">— pending —</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
