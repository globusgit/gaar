import Logo from './Logo'
import Links from './Links'

const SideNav = ({ collapsed = false }: { collapsed?: boolean }) => {
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0">
        <Logo collapsed={collapsed}/>
      </div>
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide">
        <Links collapsed={collapsed}/>
      </div>
    </div>
  )
}

export default SideNav
