"use client"

/** Asks to sign in. */
import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"

export const SignInFirst = ({ authError, loginHref }: { authError: string | null; loginHref: string }) => (
  <div>
    <Navigation />
    <main>
      <PageHeader
        object="lock"
        title={<T>Your account</T>}
        intro={<T>{authError || "Sign in with Discord to open your account settings."}</T>}
        actions={<a href={loginHref} className="btn btn-lg btn-flow">
          <T>Sign in with Discord</T>
        </a>} />
    </main>
    <Footer />
  </div>
)
