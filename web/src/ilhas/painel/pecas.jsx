import { useEffect, useRef } from 'react';
export function Trilha({ parte }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.style.setProperty('--parte', parte); }, [parte]);
  return <div className="trilha"><b ref={ref}></b></div>;
}
