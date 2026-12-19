import FormTransaksi from "../../components/FormTransaksi";

export default function HalamanTransaksi() {
  return (
    <main className="flex flex-col items-center bg-white font-sans dark:bg-black px-4">
      <h1>Transaksi</h1>
      <FormTransaksi />
    </main>
  );
}