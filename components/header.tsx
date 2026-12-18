"use client";

import React from "react";
import AccountDropdown from "@/components/navigation/account-dropdown";
import MainLogo from "./icons/main-logo";
import { DownloadCta, Navbar, MobileNavMenu } from "./navbar";

export function Header() {
  return (
    <header className="w-full border-t-0 border-b border-border/50 bg-background/75 backdrop-blur-xl backdrop-saturate-150 shadow-[0_1px_0_0_hsl(var(--border)_/_0.35)] pt-[env(safe-area-inset-top)]">
      <div className="mx-auto grid h-14 max-w-screen-2xl grid-cols-[1fr_auto_1fr] items-center gap-x-2 lg:grid-cols-[auto_1fr_auto] lg:gap-x-6 px-4 sm:h-16 sm:px-4 md:px-6 lg:px-8">
        {/* Mobile: col 1 menu · col 2 centered logo · col 3 account. Desktop lg+: logo | navbar | download + account */}
        <div className="col-start-1 justify-self-start lg:hidden">
          <MobileNavMenu />
        </div>

        <div className="col-start-2 justify-self-center lg:col-start-1 lg:justify-self-start">
          <MainLogo />
        </div>

        <div className="hidden lg:col-start-2 lg:flex lg:justify-self-start">
          <Navbar />
        </div>

        <div className="col-start-3 flex items-center gap-2 justify-self-end lg:gap-3">
          <DownloadCta className="hidden lg:inline-flex" />
          <span aria-hidden="true" className="hidden h-6 w-px bg-border/60 lg:block" />
          <AccountDropdown />
        </div>
      </div>
    </header>
  );
}
