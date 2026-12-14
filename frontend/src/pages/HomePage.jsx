import { CompleteShelfLandingPage } from '@designcodeio/threeui';
import '@designcodeio/threeui/style.css';
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../styles/landing.css';

export default function HomePage() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleTopicStart = (event) => {
      if (event.data?.type !== 'intellimock:start-topic') return;
      const topic = typeof event.data.topic === 'string' ? event.data.topic.trim() : '';
      if (!topic) return;
      navigate(`/setup?role=${encodeURIComponent(topic)}&topic=${encodeURIComponent(topic)}`);
    };
    window.addEventListener('message', handleTopicStart);
    return () => window.removeEventListener('message', handleTopicStart);
  }, [navigate]);

  return (
    <div className="shader-frame">
      <Link className="shelf-library-link" to="/career-library">
        Career Library
      </Link>
      <CompleteShelfLandingPage
        headingFont="iowan-old-style"
        bodyFont="inter"
        headingWeight="400"
        bodyWeight="400"
        primaryColor="#c87046"
        headingSize={60}
        bodySize={12}
        headingLetterSpacing={-0.055}
      />
    </div>
  );
}
