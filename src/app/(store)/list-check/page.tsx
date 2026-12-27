import { redirect } from "next/navigation";

/** "Check my list" is a chat window now: an old link opens it over the homepage. */
export default function ListCheckPage() {
  redirect("/?chat=list");
}
