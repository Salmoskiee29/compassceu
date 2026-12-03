import { setEnrollmentStatus } from "@/app/actions/admin";
import { ConfirmSubmit } from "./ConfirmSubmit";

/** "Mark refunded" / "Restore" button for one enrollment. */
export function EnrollmentAction({ id, status }: { id: string; status: string }) {
  return status === "paid" ? (
    <form action={setEnrollmentStatus.bind(null, id, "refunded")}>
      <ConfirmSubmit
        tone="danger"
        confirmText="Mark this enrollment refunded? The learner loses access to the course. (No money is moved — checkout is still in test mode.)"
      >
        Mark refunded
      </ConfirmSubmit>
    </form>
  ) : (
    <form action={setEnrollmentStatus.bind(null, id, "paid")}>
      <ConfirmSubmit confirmText="Restore this enrollment? The learner gets course access back.">Restore</ConfirmSubmit>
    </form>
  );
}
