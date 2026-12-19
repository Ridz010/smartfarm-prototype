import { redirect } from "next/navigation";

/** RT 03 is the main demonstration plot, so it is the default landing site. */
export default function Home() {
  redirect("/rt03");
}
