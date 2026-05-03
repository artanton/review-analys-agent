import ReviewAnalyzer from './components/ReviewAnalyzer';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <main className="flex-grow py-12">
        <ReviewAnalyzer />
      </main>
      <footer className="py-8 text-center text-gray-400 text-sm border-t border-gray-100 bg-white">
        &copy; {new Date().getFullYear()} Customer Intelligence Agent &bull; Built with Gemini
      </footer>
    </div>
  );
}
