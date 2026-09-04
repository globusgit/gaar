import Image from "next/image";

const Logo = ({ collapsed = false }: { collapsed?: boolean }) => {
  return (
    <div
      className={`flex h-24 items-center overflow-hidden transition-all duration-200 ${
        collapsed ? "lg:justify-center lg:px-2" : "justify-start px-1"
      }`}
    >
      <div className={collapsed ? "w-11 overflow-hidden" : "w-[200px]"}>
        <Image
          src="/gaar-logo.svg"
          alt="GAAR"
          width={200}
          height={54}
          priority
          className="h-auto w-[200px] max-w-none"
        />
      </div>
    </div>
  );
};

export default Logo;
