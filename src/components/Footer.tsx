export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-50 mt-auto">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1 max-w-[65ch]">
          <p className="text-sm font-semibold text-zinc-900">FrameVault</p>
          <p className="text-sm text-zinc-600">
            Media search, previews, and direct downloads powered by the{' '}
            <a
              href="https://pixabay.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#1D4ED8] hover:underline font-medium"
            >
              Pixabay API
            </a>
            . All search responses are cached for 24 hours.
          </p>
        </div>

        <p className="text-sm text-zinc-600 whitespace-nowrap shrink-0">
          Pixabay Content License
        </p>
      </div>
    </footer>
  );
}
