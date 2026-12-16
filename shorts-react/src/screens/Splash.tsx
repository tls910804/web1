import { tt } from '../i18n';

export function Splash() {
  return (
    <section className="screen splash">
      <img className="logo" src={`${import.meta.env.BASE_URL}icon-512.png`} alt="" width={96} height={96} />
      <h1>{tt('문장 쇼츠')}</h1>
      <p>{tt('한 문장씩 넘기며 배우는 외국어')}</p>
    </section>
  );
}
