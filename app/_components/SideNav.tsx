import Logo from './Logo'
import Links from './Links'

const SideNav = () => {
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0">
        <Logo/>
      </div>
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide">
        <Links/>
      </div>
    </div>
  )
}

export default SideNav