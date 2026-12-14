import { Redirect } from "expo-router";
import { useAuth } from "@/context/AuthContext";

export default function Index() {
  const { user } = useAuth();

  if (!user) return <Redirect href="/Login" />;
  return <Redirect href={user.role === "admin" ? "/Admin" : "/Home"} />;
}