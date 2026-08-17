import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { XCircle } from "lucide-react";

export default function PaymentCancel() {
  return (
    <div className="min-h-[calc(100vh-4rem)] grid place-items-center px-6">
      <div className="text-center max-w-md" data-testid="payment-cancel-page">
        <XCircle className="w-16 h-16 text-muted-foreground mx-auto" />
        <h1 className="font-display text-3xl mt-6">Checkout cancelled</h1>
        <p className="text-muted-foreground mt-3">No worries — your stay is still available. You weren't charged.</p>
        <div className="flex gap-3 justify-center mt-8">
          <Link to="/"><Button className="rounded-full bg-primary hover:bg-[#C84B3A]">Keep exploring</Button></Link>
        </div>
      </div>
    </div>
  );
}
