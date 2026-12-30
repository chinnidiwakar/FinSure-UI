import { useParams } from "react-router-dom";
import { AccountDetailContent } from "@/components/accounts/AccountDetailContent";

export function AccountDetailPage() {
  const { id = "" } = useParams();
  return <AccountDetailContent key={id} id={id} />;
}
