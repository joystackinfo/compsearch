import type { Competition } from "../lib";
import { isVerified } from "../lib";

type Props = {
  list: Competition[];
  msg: string;
  onEdit: (c: Competition) => void;
  onDelete: (c: Competition) => void;
};

export default function AdminList({ list, msg, onEdit, onDelete }: Props) {
  return (
    <div className="box wideform">
      <h2>All competitions ({list.length})</h2>
      {msg && <p className="muted">{msg}</p>}
      {list.map((c) => (
        <div className="arow" key={c._id}>
          <span className="info">
            {c.name}
            <small className="muted">
              {c.status === "next-year" ? `Check again ${c.checkOn ?? "(no date)"}` : c.deadline ?? "no deadline"}
            </small>
            {c.status === "next-year" ? (
              <span className="chip">Next year</span>
            ) : !isVerified(c) ? (
              <span className="chip amber">To check</span>
            ) : null}
          </span>
          <span className="btns">
            <button className="b" onClick={() => onEdit(c)}>Edit</button>
            <button className="b" onClick={() => onDelete(c)}>Delete</button>
          </span>
        </div>
      ))}
    </div>
  );
}